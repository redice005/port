import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { getProduct } from "@/lib/products.functions";
import { createOrder } from "@/lib/orders.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCurrency } from "@/lib/currency-context";
import { formatPrice } from "@/lib/format";
import { useAuth } from "@/lib/use-auth";

const productQuery = (id: string) =>
  queryOptions({ queryKey: ["product", id], queryFn: () => getProduct({ data: { id } }) });

export const Route = createFileRoute("/book/$id")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(productQuery(params.id)),
  head: () => ({
    meta: [
      { title: "Book your import — Portlink Kenya" },
      {
        name: "description",
        content:
          "Reserve your imported item with a 40% deposit. Free shipping and the balance paid on delivery.",
      },
      { property: "og:title", content: "Book your import — Portlink Kenya" },
      { property: "og:description", content: "Reserve with 40% deposit, pay the rest on delivery." },
    ],
  }),
  errorComponent: () => (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-xl font-semibold">Booking is unavailable right now</h1>
    </div>
  ),
  notFoundComponent: () => (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-xl font-semibold">Product not found</h1>
    </div>
  ),
  component: BookPage,
});

function BookPage() {
  const { id } = Route.useParams();
  const { data: product } = useSuspenseQuery(productQuery(id));
  const { currency } = useCurrency();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const book = useServerFn(createOrder);
  const [busy, setBusy] = useState(false);
  const [qty, setQty] = useState(1);

  if (!product) return null;
  const unit = product.price_usd * (1 - product.discount_percent / 100);
  const total = unit * qty;
  const deposit = total * 0.4;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const order = await book({
        data: {
          product_id: id,
          quantity: qty,
          full_name: String(fd.get("full_name") ?? ""),
          phone: String(fd.get("phone") ?? ""),
          delivery_location: String(fd.get("delivery_location") ?? ""),
          notes: String(fd.get("notes") ?? "") || undefined,
        },
      });
      toast.success("Booking saved — now pay your 40% deposit via M-Pesa.");
      navigate({ to: "/orders" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create booking");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-8 px-4 py-10 md:grid-cols-[1fr_320px]">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Book your import</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Reserve with a 40% deposit. Our team confirms payment details by phone.
        </p>

        {!user && !loading ? (
          <div className="mt-8 rounded-2xl border border-border bg-card p-6">
            <p className="text-sm">Sign in to complete your booking.</p>
            <Button asChild className="mt-4 rounded-full">
              <Link to="/auth">Sign in or create account</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-8 grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="full_name">Full name</Label>
              <Input id="full_name" name="full_name" required minLength={2} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="phone">Phone number</Label>
              <Input id="phone" name="phone" required placeholder="+254..." />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="delivery_location">Delivery location</Label>
              <Input id="delivery_location" name="delivery_location" required placeholder="Nairobi, Westlands" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="qty">Quantity</Label>
              <Input
                id="qty"
                type="number"
                min={1}
                max={10}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="notes">Notes (optional)</Label>
              <Textarea id="notes" name="notes" rows={3} placeholder="Colour, variant, timing…" />
            </div>
            <Button type="submit" size="lg" className="mt-2 rounded-full" disabled={busy}>
              {busy ? "Booking…" : `Confirm booking · ${formatPrice(deposit, currency)} deposit`}
            </Button>
          </form>
        )}
      </div>

      <aside className="h-fit rounded-2xl border border-border bg-card p-5">
        <img
          src={product.images[0] ?? "/placeholder.svg"}
          alt={product.name}
          className="aspect-4/3 w-full rounded-xl object-cover"
        />
        <h2 className="mt-3 font-semibold">{product.name}</h2>
        <dl className="mt-4 grid gap-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Unit price</dt>
            <dd>{formatPrice(unit, currency)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Quantity</dt>
            <dd>{qty}</dd>
          </div>
          <div className="flex justify-between font-medium">
            <dt>Total</dt>
            <dd>{formatPrice(total, currency)}</dd>
          </div>
          <div className="flex justify-between text-price font-semibold">
            <dt>Deposit (40%)</dt>
            <dd>{formatPrice(deposit, currency)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Balance on delivery</dt>
            <dd>{formatPrice(total - deposit, currency)}</dd>
          </div>
        </dl>
        <p className="mt-4 text-xs text-muted-foreground">
          Free shipping · arrives in about {product.delivery_days} days · free cancellation within 3
          days.
        </p>
      </aside>
    </div>
  );
}
