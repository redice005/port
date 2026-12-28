const BASE = "https://api.palpluss.com/v1";

function authHeader() {
  const key = process.env["PALPLUSS_API_KEY"];
  if (!key) throw new Error("M-Pesa payments are not configured yet");
  return "Basic " + Buffer.from(`${key}:`).toString("base64");
}

export type PalTx = {
  id: string;
  status: string; // PENDING | SUCCESS | FAILED | CANCELLED | EXPIRED
  amount: number;
  external_reference?: string | null;
  mpesa_receipt?: string | null;
};

export async function initiateStk(input: {
  amount: number;
  phone: string;
  reference: string;
  callbackUrl: string;
}): Promise<{ transactionId: string }> {
  const channelId = process.env["PALPLUSS_CHANNEL_ID"];
  const res = await fetch(`${BASE}/payments/stk`, {
    method: "POST",
    headers: { Authorization: authHeader(), "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: input.amount,
      phone: input.phone,
      accountReference: input.reference.slice(0, 12),
      transactionDesc: "PortlinkDep",
      callbackUrl: input.callbackUrl,
      ...(channelId ? { channelId, paymentChannelId: channelId } : {}),
    }),
  });
  const json = (await res.json().catch(() => null)) as
    | { success: boolean; data?: { transactionId: string }; error?: { code?: string; message?: string } }
    | null;
  if (!res.ok || !json?.success || !json.data) {
    console.error("PalPluss STK error", res.status, json);
    const code = json?.error?.code;
    if (code === "INVALID_PHONE") throw new Error("That phone number isn't a valid M-Pesa number");
    if (code === "STK_TEMP_BANNED" || code === "TRANSACTION_HEALTH_BLOCKED")
      throw new Error("M-Pesa payments are paused for a moment. Please try again later.");
    throw new Error("Could not send the M-Pesa prompt. Please try again.");
  }
  return { transactionId: json.data.transactionId };
}

export async function getTransaction(id: string): Promise<PalTx | null> {
  const res = await fetch(`${BASE}/transactions/${encodeURIComponent(id)}`, {
    headers: { Authorization: authHeader() },
  });
  if (!res.ok) return null;
  const json = (await res.json().catch(() => null)) as { data?: Record<string, unknown> } | null;
  const d = (json?.data ?? json) as Record<string, unknown> | null;
  if (!d) return null;
  return {
    id: String(d["transaction_id"] ?? d["id"] ?? id),
    status: String(d["status"] ?? "PENDING"),
    amount: Number(d["amount"] ?? 0),
    external_reference: (d["external_reference"] as string) ?? null,
    mpesa_receipt: (d["mpesa_receipt"] as string) ?? null,
  };
}

/** Apply a verified PalPluss transaction to the matching order. */
export async function applyTransaction(tx: PalTx) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: order } = await supabaseAdmin
    .from("orders")
    .select("id, payment_status, deposit_kes")
    .eq("payment_tx_id", tx.id)
    .maybeSingle();
  if (!order || order.payment_status === "paid") return order?.payment_status ?? null;
  let next = order.payment_status;
  if (tx.status === "SUCCESS" && Number(order.deposit_kes ?? 0) <= tx.amount) next = "paid";
  else if (["FAILED", "CANCELLED", "EXPIRED"].includes(tx.status)) next = "failed";
  if (next !== order.payment_status) {
    await supabaseAdmin
      .from("orders")
      .update({
        payment_status: next,
        mpesa_receipt: tx.mpesa_receipt ?? null,
        deposit_paid_at: next === "paid" ? new Date().toISOString() : null,
      })
      .eq("id", order.id);
  }
  return next;
}
