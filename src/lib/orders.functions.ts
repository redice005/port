import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { fetchProduct } from "./products.server";
import type { Order } from "./types";

const DEPOSIT_RATE = 0.4;

export const createOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        product_id: z.string(),
        quantity: z.number().int().min(1).max(10),
        full_name: z.string().min(2),
        phone: z.string().min(5),
        delivery_location: z.string().min(3),
        notes: z.string().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const product = await fetchProduct(data.product_id);
    if (!product) throw new Error("Product not found");
    if (product.stock < data.quantity) throw new Error("Not enough stock");

    const total = product.price_usd * data.quantity;
    const deposit = Math.round(total * DEPOSIT_RATE * 100) / 100;
    const balance = Math.round((total - deposit) * 100) / 100;

    const { supabase, userId } = context;
    const insert = {
      user_id: userId,
      product_id: product.id,
      quantity: data.quantity,
      unit_price_usd: product.price_usd,
      total_usd: total,
      deposit_usd: deposit,
      balance_usd: balance,
      currency: "KES",
      status: "Booked",
      delivery_days: product.delivery_days,
      full_name: data.full_name,
      phone: data.phone,
      delivery_location: data.delivery_location,
      notes: data.notes ?? null,
    };
    const { data: row, error } = await supabase
      .from("orders")
      .insert(insert)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row as Order;
  });

export const getMyOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("orders")
      .select("*, products(name, images)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((o) => ({
      ...o,
      product_name: (o.products as { name: string })?.name,
      product_image: (o.products as { images: string[] })?.images?.[0],
    })) as Order[];
  });

export const cancelOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    // fetch order, verify ownership + within 3-day window
    const { data: order, error } = await supabase
      .from("orders")
      .select("*")
      .eq("id", data.id)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!order) throw new Error("Order not found");
    if (order.status === "Delivered") throw new Error("Delivered orders cannot be cancelled");
    if (order.cancelled_at) throw new Error("Order already cancelled");
    const created = new Date(order.created_at).getTime();
    const threeDays = 3 * 24 * 60 * 60 * 1000;
    if (Date.now() - created > threeDays) {
      throw new Error("Cancellation window (3 days) has passed");
    }
    const { data: updated, error: upErr } = await supabase
      .from("orders")
      .update({ status: "Cancelled", cancelled_at: new Date().toISOString() })
      .eq("id", data.id)
      .select("*")
      .single();
    if (upErr) throw new Error(upErr.message);
    return updated as Order;
  });

export const getOrderByCode = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ code: z.string() }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin: supabase } = await import("@/integrations/supabase/client.server");
    // public tracking by order id (no auth) — read only public-ish; use admin client
    const { data: order, error } = await supabase
      .from("orders")
      .select("*, products(name, images)")
      .eq("id", data.code)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!order) return null;
    return {
      ...order,
      product_name: (order.products as { name: string })?.name,
      product_image: (order.products as { images: string[] })?.images?.[0],
    } as Order;
  });

export const payDeposit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ id: z.string().uuid(), phone: z.string().min(9).max(15) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: order, error } = await supabase
      .from("orders")
      .select("id, deposit_usd, payment_status, cancelled_at")
      .eq("id", data.id)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!order) throw new Error("Order not found");
    if (order.cancelled_at) throw new Error("This order was cancelled");
    if (order.payment_status === "paid") throw new Error("Deposit already paid");

    const { KES_RATE } = await import("./format");
    const { initiateStk } = await import("./palpluss.server");
    const { getRequest } = await import("@tanstack/react-start/server");
    const amount = Math.ceil(Number(order.deposit_usd) * KES_RATE);
    const origin = new URL(getRequest().url).origin.replace(/^http:/, "https:");
    const { transactionId } = await initiateStk({
      amount,
      phone: data.phone,
      reference: `PL${order.id.slice(0, 8).toUpperCase()}`,
      callbackUrl: `${origin}/api/public/palpluss-webhook`,
    });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("orders")
      .update({ payment_status: "pending", payment_tx_id: transactionId, deposit_kes: amount })
      .eq("id", order.id);
    return { amount };
  });

export const checkDepositStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: order } = await context.supabase
      .from("orders")
      .select("payment_status, payment_tx_id")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!order) throw new Error("Order not found");
    if (order.payment_status !== "pending" || !order.payment_tx_id) return order.payment_status;
    const { getTransaction, applyTransaction } = await import("./palpluss.server");
    const tx = await getTransaction(order.payment_tx_id);
    return tx ? ((await applyTransaction(tx)) ?? order.payment_status) : order.payment_status;
  });
