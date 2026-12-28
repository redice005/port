import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { getProducts } from "@/lib/products.functions";
import { ProductCard } from "@/components/product-card";
import { Button } from "@/components/ui/button";
import { COUNTRY_FLAGS } from "@/lib/format";

const catQuery = (category: string) =>
  queryOptions({
    queryKey: ["products", "category", category],
    queryFn: () => getProducts({ data: { category } }),
  });

export const Route = createFileRoute("/category/$category")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(catQuery(params.category)),
  head: ({ params }) => ({
    meta: [
      { title: `${params.category} imports to Kenya — Portlink Kenya` },
      {
        name: "description",
        content: `Shop imported ${params.category.toLowerCase()} from trusted source countries. 40% deposit, free shipping and delivery in 5–8 days.`,
      },
      { property: "og:title", content: `${params.category} — Portlink Kenya` },
      {
        property: "og:description",
        content: `Curated ${params.category.toLowerCase()} sourced from the world's best makers.`,
      },
    ],
  }),
  component: CategoryPage,
});

function CategoryPage() {
  const { category } = Route.useParams();
  const { data: products } = useSuspenseQuery(catQuery(category));
  const [country, setCountry] = useState<string | null>(null);

  const countries = Array.from(new Set(products.map((p) => p.source_country))).sort();
  const shown = country ? products.filter((p) => p.source_country === country) : products;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <nav className="text-sm text-muted-foreground">
        <Link to="/" className="hover:text-foreground">
          Home
        </Link>{" "}
        / <span className="text-foreground">{category}</span>
      </nav>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">{category}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Sourced from countries known for building the best {category.toLowerCase()}.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={country ? "outline" : "default"}
          className="rounded-full"
          onClick={() => setCountry(null)}
        >
          All source countries
        </Button>
        {countries.map((c) => {
          const code = products.find((p) => p.source_country === c)?.country_code ?? "";
          return (
            <Button
              key={c}
              size="sm"
              variant={country === c ? "default" : "outline"}
              className="rounded-full"
              onClick={() => setCountry(c)}
            >
              {COUNTRY_FLAGS[code] ?? "🌍"} {c}
            </Button>
          );
        })}
      </div>

      <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {shown.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
      {shown.length === 0 && (
        <p className="mt-16 text-center text-muted-foreground">Nothing here yet — check back soon.</p>
      )}
    </div>
  );
}
