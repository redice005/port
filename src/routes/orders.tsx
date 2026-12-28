import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { PayDeposit } from "@/components/pay-deposit";
import { cancelOrder, getMyOrders } from "@/lib/orders.functions";
import { addReview } from "@/lib/reviews.functions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/use-auth";
import { useCurrency } from "@/lib/currency-context";
import { formatPrice } from "@/lib/format";

export const Route = createFileRoute("/orders")({
  head: () => ({
    meta: [
      { title: "My orders — Portlink Kenya" },
      {
        name: "description",
        content: "View your Portlink Kenya bookings, cancel within 3 days and review delivered items.",
      },
      { property: "og:title", content: "My orders — Portlink Kenya" },
      { property: "og:description", content: "Your bookings, deliveries and cancellations." },
    ],
  }),
  component: OrdersPage,
});

function OrdersPage() {
  const { user, loading } = useAuth();
  const { currency } = useCurrency();
  const qc = useQueryClient();
  const listFn = useServerFn(getMyOrders);
  const cancelFn = useServerFn(cancelOrder);
  const reviewFn = useServerFn(addReview);

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["my-orders"],
    queryFn: () => listFn({}),
    enabled: !!user,
  });

  const cancel = useMutation({
    mutationFn: (id: string) => cancelFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Order cancelled");
      qc.invalidateQueries({ queryKey: ["my-orders"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not cancel"),
  });

  const review = useMutation({
    mutationFn: (v: { product_id: string; comment: string; rating: number }) =>
      reviewFn({ data: v }),
    onSuccess: () => toast.success("Thanks for your review!"),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not submit review"),
  });

  if (!user && !loading) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-2xl font-bold">Sign in to see your orders</h1>
        <Button asChild className="mt-6 rounded-full">
          <Link to="/auth">Sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight">My orders</h1>
      {isLoading && <p className="mt-6 text-sm text-muted-foreground">Loading…</p>}
      {!isLoading && orders.length === 0 && (
        <p className="mt-6 text-sm text-muted-foreground">
          No bookings yet.{" "}
          <Link to="/browse" className="text-primary underline">
            Browse imports
          </Link>
          .
        </p>
      )}

      <div className="mt-6 grid gap-4">
        {orders.map((o) => {
          const canCancel =
            !o.cancelled_at &&
            o.status !== "Delivered" &&
            Date.now() - new Date(o.created_at).getTime() < 3 * 86400000;
          return (
            <div key={o.id} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-center gap-4">
                {o.product_image && (
                  <img src={o.product_image} alt="" className="size-16 rounded-xl object-cover" />
                )}
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold">{o.product_name}</h2>
                  <p className="text-xs text-muted-foreground">Code: {o.id}</p>
                  <p className="text-sm text-muted-foreground">
                    Qty {o.quantity} · Total {formatPrice(o.total_usd, currency)} · Balance{" "}
                    {formatPrice(o.balance_usd, currency)}
                  </p>
                </div>
                <Badge variant={o.status === "Cancelled" ? "destructive" : "secondary"}>
                  {o.status}
                </Badge>
              </div>

              <div className="mt-3 text-sm">
                {o.payment_status === "paid" ? (
                  <p className="font-medium text-primary">
                    Deposit paid{o.mpesa_receipt ? ` · M-Pesa ${o.mpesa_receipt}` : ""}
                  </p>
                ) : !o.cancelled_at ? (
                  <PayDeposit orderId={o.id} defaultPhone={o.phone} status={o.payment_status} />
                ) : null}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild size="sm" variant="outline" className="rounded-full">
                  <Link to="/track" search={{ code: o.id }}>
                    Track
                  </Link>
                </Button>
                {canCancel && (
                  <Button
                    size="sm"
                    variant="destructive"
                    className="rounded-full"
                    onClick={() => cancel.mutate(o.id)}
                    disabled={cancel.isPending}
                  >
                    Cancel (free within 3 days)
                  </Button>
                )}
              </div>

              {o.status === "Delivered" && (
                <form
                  className="mt-4 grid gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    review.mutate({
                      product_id: o.product_id,
                      rating: Number(fd.get("rating")),
                      comment: String(fd.get("comment") ?? ""),
                    });
                    e.currentTarget.reset();
                  }}
                >
                  <label className="text-sm font-medium">Leave a review</label>
                  <select
                    name="rating"
                    defaultValue="5"
                    className="h-9 w-28 rounded-md border border-input bg-background px-2 text-sm"
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} star{r === 1 ? "" : "s"}
                      </option>
                    ))}
                  </select>
                  <Textarea name="comment" rows={2} required placeholder="How was it?" />
                  <Button type="submit" size="sm" className="w-fit rounded-full">
                    Submit review
                  </Button>
                </form>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
