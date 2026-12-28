import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ShieldCheck, Truck, Wallet, Star } from "lucide-react";
import { getProduct, getReviews } from "@/lib/products.functions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useCurrency } from "@/lib/currency-context";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { COUNTRY_FLAGS, formatPrice } from "@/lib/format";

const productQuery = (id: string) =>
  queryOptions({ queryKey: ["product", id], queryFn: () => getProduct({ data: { id } }) });

const reviewsQuery = (id: string) =>
  queryOptions({
    queryKey: ["reviews", id],
    queryFn: () => getReviews({ data: { productId: id } }),
  });

export const Route = createFileRoute("/product/$id")({
  loader: async ({ context, params }) => {
    const product = await context.queryClient.ensureQueryData(productQuery(params.id));
    if (!product) throw notFound();
    void context.queryClient.ensureQueryData(reviewsQuery(params.id));
    return { product };
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return { meta: [{ title: "Product unavailable — Portlink Kenya" }, { name: "robots", content: "noindex" }] };
    }
    const p = loaderData.product;
    return {
      meta: [
        { title: `${p.name} — import to Kenya | Portlink Kenya` },
        { name: "description", content: p.description.slice(0, 155) },
        { property: "og:title", content: `${p.name} — Portlink Kenya` },
        { property: "og:description", content: p.description.slice(0, 155) },
      ],
    };
  },
  errorComponent: () => (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-xl font-semibold">We couldn't load this product</h1>
      <Button asChild className="mt-6">
        <Link to="/browse">Back to browse</Link>
      </Button>
    </div>
  ),
  notFoundComponent: () => (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-xl font-semibold">Product not found</h1>
      <Button asChild className="mt-6">
        <Link to="/browse">Back to browse</Link>
      </Button>
    </div>
  ),
  component: ProductDetail,
});

function ProductDetail() {
  const { id } = Route.useParams();
  const { data: product } = useSuspenseQuery(productQuery(id));
  const { data: reviews } = useSuspenseQuery(reviewsQuery(id));
  const { currency, toggle } = useCurrency();
  const [active, setActive] = useState(0);
  const qc = useQueryClient();

  useEffect(() => {
    const channel = supabase
      .channel(`reviews-${id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reviews", filter: `product_id=eq.${id}` },
        () => {
          void qc.invalidateQueries({ queryKey: ["reviews", id] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [id, qc]);


  if (!product) return null;
  const discounted = product.price_usd * (1 - product.discount_percent / 100);
  const deposit = discounted * 0.4;
  const balance = discounted - deposit;
  const avg =
    reviews.length > 0 ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <nav className="text-sm text-muted-foreground">
        <Link to="/browse" className="hover:text-foreground">
          Browse
        </Link>{" "}
        / <span className="text-foreground">{product.name}</span>
      </nav>

      <div className="mt-4 grid gap-10 lg:grid-cols-2">
        <div>
          <div className="overflow-hidden rounded-2xl border border-border bg-secondary">
            <img
              src={product.images[active] ?? "/placeholder.svg"}
              alt={product.name}
              className="aspect-4/3 w-full object-cover"
            />
          </div>
          {product.images.length > 1 && (
            <div className="mt-3 flex gap-2">
              {product.images.map((img, i) => (
                <button
                  key={img}
                  onClick={() => setActive(i)}
                  className={`size-16 overflow-hidden rounded-lg border ${i === active ? "border-primary" : "border-border"}`}
                  aria-label={`View image ${i + 1}`}
                >
                  <img src={img} alt="" className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {product.brand} · {product.subcategory}
          </span>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{product.name}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className="rounded-full bg-secondary px-2 py-1">
              {COUNTRY_FLAGS[product.country_code] ?? "🌍"} Made in {product.source_country}
            </span>
            {avg !== null && (
              <span className="inline-flex items-center gap-1">
                <Star className="size-4 fill-accent text-accent" /> {avg.toFixed(1)} ({reviews.length})
              </span>
            )}
          </p>

          <div className="mt-6 flex items-center gap-3">
            <span className="text-3xl font-bold text-price">{formatPrice(discounted, currency)}</span>
            {product.discount_percent > 0 && (
              <>
                <span className="text-muted-foreground line-through">
                  {formatPrice(product.price_usd, currency)}
                </span>
                <Badge className="rounded-full bg-accent text-accent-foreground">
                  -{product.discount_percent}%
                </Badge>
              </>
            )}
            <Button variant="outline" size="sm" className="ml-auto rounded-full" onClick={toggle}>
              Show in {currency === "USD" ? "KES" : "USD"}
            </Button>
          </div>

          <div className="mt-6 grid gap-3 rounded-2xl border border-border bg-card p-4 text-sm">
            <p className="flex items-center gap-2">
              <Wallet className="size-4 text-primary" /> Pay {formatPrice(deposit, currency)} deposit
              (40%) to book
            </p>
            <p className="flex items-center gap-2">
              <Truck className="size-4 text-primary" /> Free shipping · arrives in about{" "}
              {product.delivery_days} days
            </p>
            <p className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-primary" /> Balance {formatPrice(balance, currency)}{" "}
              on delivery · cancel free within 3 days
            </p>
          </div>

          <div className="mt-6 flex gap-3">
            <Button asChild size="lg" className="rounded-full" disabled={product.stock <= 0}>
              <Link to="/book/$id" params={{ id: product.id }}>
                {product.stock > 0 ? "Book this item" : "Out of stock"}
              </Link>
            </Button>
          </div>

          <p className="mt-6 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
            {product.description}
          </p>
        </div>
      </div>

      <section className="mt-14">
        <h2 className="text-xl font-semibold">Customer reviews</h2>
        {reviews.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            No reviews yet — buyers can review after delivery.
          </p>
        ) : (
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {reviews.map((r) => (
              <li key={r.id} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex items-center gap-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`size-4 ${i < r.rating ? "fill-accent text-accent" : "text-muted-foreground"}`}
                    />
                  ))}
                  <span className="ml-2 text-sm font-medium">{r.author_name}</span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{r.comment}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
