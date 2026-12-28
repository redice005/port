import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { z } from "zod";
import { PackageSearch, Timer } from "lucide-react";
import { getOrderByCode } from "@/lib/orders.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCurrency } from "@/lib/currency-context";
import { formatPrice } from "@/lib/format";

const STEPS = ["Booked", "Processing", "Shipped", "In Transit", "Delivered"];

export const Route = createFileRoute("/track")({
  validateSearch: z.object({ code: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Track your order — Portlink Kenya" },
      {
        name: "description",
        content:
          "Enter your Portlink Kenya order code to see live shipping status and a countdown to delivery.",
      },
      { property: "og:title", content: "Track your order — Portlink Kenya" },
      { property: "og:description", content: "Live status and delivery countdown for your import." },
    ],
  }),
  component: TrackPage,
});

function TrackPage() {
  const { code } = Route.useSearch();
  const navigate = useNavigate();
  const [value, setValue] = useState(code ?? "");
  const fetchOrder = useServerFn(getOrderByCode);
  const { currency } = useCurrency();

  const { data: order, isFetching } = useQuery({
    queryKey: ["track", code],
    queryFn: () => fetchOrder({ data: { code: code! } }),
    enabled: !!code,
  });

  const eta = order
    ? new Date(new Date(order.created_at).getTime() + order.delivery_days * 86400000)
    : null;
  const daysLeft = eta ? Math.ceil((eta.getTime() - Date.now()) / 86400000) : null;
  const stepIndex = order ? STEPS.indexOf(order.status) : -1;

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight">Track your order</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Paste the order code from your confirmation to see live progress.
      </p>

      <form
        className="mt-6 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          navigate({ to: "/track", search: { code: value.trim() || undefined } });
        }}
      >
        <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Order code" />
        <Button type="submit" className="rounded-full">
          Track
        </Button>
      </form>

      {code && isFetching && <p className="mt-8 text-sm text-muted-foreground">Looking up…</p>}

      {code && !isFetching && !order && (
        <p className="mt-8 flex items-center gap-2 text-sm text-muted-foreground">
          <PackageSearch className="size-4" /> No order found with that code.
        </p>
      )}

      {order && (
        <div className="mt-8 rounded-2xl border border-border bg-card p-6">
          <div className="flex items-center gap-4">
            {order.product_image && (
              <img
                src={order.product_image}
                alt={order.product_name ?? "Product"}
                className="size-20 rounded-xl object-cover"
              />
            )}
            <div>
              <h2 className="font-semibold">{order.product_name}</h2>
              <p className="text-sm text-muted-foreground">
                Qty {order.quantity} · Total {formatPrice(order.total_usd, currency)}
              </p>
              <p className="text-sm text-muted-foreground">
                Balance on delivery {formatPrice(order.balance_usd, currency)}
              </p>
            </div>
          </div>

          {order.status === "Cancelled" ? (
            <p className="mt-6 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
              This order was cancelled.
            </p>
          ) : (
            <>
              <ol className="mt-6 grid gap-2">
                {STEPS.map((s, i) => (
                  <li key={s} className="flex items-center gap-3 text-sm">
                    <span
                      className={`size-2.5 rounded-full ${i <= stepIndex ? "bg-primary" : "bg-border"}`}
                    />
                    <span className={i <= stepIndex ? "font-medium" : "text-muted-foreground"}>
                      {s}
                    </span>
                  </li>
                ))}
              </ol>
              <p className="mt-6 flex items-center gap-2 text-sm">
                <Timer className="size-4 text-primary" />
                {daysLeft !== null && daysLeft > 0
                  ? `About ${daysLeft} day${daysLeft === 1 ? "" : "s"} to delivery (est. ${eta!.toLocaleDateString()})`
                  : "Arriving any moment now"}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
