import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Search, ShieldCheck, Truck, Wallet, Timer } from "lucide-react";
import { getFeaturedProducts } from "@/lib/products.functions";
import { ProductCard } from "@/components/product-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { COUNTRY_FLAGS, COUNTRY_NAMES } from "@/lib/format";
import { useNavigate } from "@tanstack/react-router";

const featuredQuery = queryOptions({
  queryKey: ["featured"],
  queryFn: () => getFeaturedProducts({ data: { limit: 8 } }),
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Portlink Kenya — Import electronics & motorbikes to Kenya" },
      {
        name: "description",
        content:
          "Book phones, laptops, TVs and motorbikes from the US, Japan, Korea, China, India and Germany. 40% deposit, free shipping, balance on delivery in 5–8 days.",
      },
      { property: "og:title", content: "Portlink Kenya — Global imports, delivered home" },
      {
        property: "og:description",
        content: "Curated imports with a 40% deposit, free shipping and delivery in 5–8 days.",
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(featuredQuery),
  component: Home,
});

function Home() {
  const { data: products } = useSuspenseQuery(featuredQuery);
  const navigate = useNavigate();
  const [q, setQ] = useState("");

  return (
    <div>
      <section className="relative overflow-hidden">
        <img
          src="/hero-port.jpg"
          alt="Cargo port at sunrise with containers ready for shipping"
          className="absolute inset-0 size-full object-cover"
        />
        <div
          className="absolute inset-0 opacity-90"
          style={{ background: "var(--gradient-hero)" }}
          aria-hidden
        />
        <div className="relative mx-auto max-w-6xl px-4 py-20 text-primary-foreground md:py-28">
          <span className="inline-flex items-center gap-2 rounded-full bg-background/15 px-3 py-1 text-xs font-medium backdrop-blur">
            <ShieldCheck className="size-3.5" /> Trusted imports for Kenya
          </span>
          <h1 className="mt-5 max-w-2xl text-4xl font-bold leading-tight tracking-tight md:text-6xl">
            The world's best gear, delivered to your door in Kenya.
          </h1>
          <p className="mt-4 max-w-xl text-base opacity-90 md:text-lg">
            Pay a 40% deposit to book, we handle shipping for free, and you settle the 60% balance
            when it arrives — usually in 5 to 8 days.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigate({ to: "/browse", search: { q: q || undefined } });
            }}
            className="mt-8 flex max-w-lg gap-2"
          >
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search phones, laptops, motorbikes…"
                aria-label="Search the catalogue"
                className="h-12 rounded-full border-0 bg-background pl-11 text-foreground"
              />
            </div>
            <Button type="submit" size="lg" className="h-12 rounded-full bg-accent text-accent-foreground hover:bg-accent/90">
              Search
            </Button>
          </form>

          <dl className="mt-10 grid max-w-2xl grid-cols-3 gap-4">
            {[
              { k: "5–8 days", v: "Typical delivery" },
              { k: "40%", v: "Deposit to book" },
              { k: "KES 0", v: "Shipping cost" },
            ].map((s) => (
              <div key={s.k} className="rounded-2xl bg-background/12 p-4 backdrop-blur">
                <dt className="text-2xl font-bold">{s.k}</dt>
                <dd className="text-xs opacity-85">{s.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-2xl font-bold tracking-tight">Shop by category</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {[
            {
              slug: "Electronics",
              title: "Electronics",
              copy: "Flagship phones, laptops, TVs and audio.",
              img: "/products/phone-flagship.jpg",
            },
            {
              slug: "Motorbikes",
              title: "Motorbikes",
              copy: "Commuters, sport, adventure and cruisers.",
              img: "/products/bike-adventure.jpg",
            },
          ].map((c) => (
            <Link
              key={c.slug}
              to="/category/$category"
              params={{ category: c.slug }}
              className="group relative overflow-hidden rounded-3xl border border-border"
            >
              <img
                src={c.img}
                alt={c.title}
                className="h-56 w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-linear-to-t from-ink/85 to-transparent" />
              <div className="absolute bottom-0 p-6 text-ink-foreground">
                <h3 className="text-xl font-bold">{c.title}</h3>
                <p className="text-sm opacity-85">{c.copy}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-4">
        <h2 className="text-2xl font-bold tracking-tight">Source countries</h2>
        <div className="mt-5 flex flex-wrap gap-2">
          {Object.keys(COUNTRY_NAMES).map((code) => (
            <Link
              key={code}
              to="/browse"
              search={{ country: COUNTRY_NAMES[code] }}
              className="rounded-full border border-border bg-card px-4 py-2 text-sm font-medium transition-colors hover:bg-secondary"
            >
              {COUNTRY_FLAGS[code]} {COUNTRY_NAMES[code]}
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl font-bold tracking-tight">Featured deals</h2>
          <Link to="/browse" className="text-sm font-medium text-primary">
            View all
          </Link>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="grid gap-4 rounded-3xl bg-secondary p-8 sm:grid-cols-3">
          {[
            { icon: Wallet, t: "Book with 40%", d: "Reserve your item with a small deposit." },
            { icon: Truck, t: "Free shipping", d: "We cover freight, duties and last-mile." },
            { icon: Timer, t: "Cancel in 3 days", d: "Change your mind within 72 hours, no fees." },
          ].map((f) => (
            <div key={f.t}>
              <f.icon className="size-6 text-primary" />
              <h3 className="mt-3 font-semibold">{f.t}</h3>
              <p className="text-sm text-muted-foreground">{f.d}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
