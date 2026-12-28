import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { getProducts } from "@/lib/products.functions";
import { ProductCard } from "@/components/product-card";
import { Button } from "@/components/ui/button";
import { COUNTRY_NAMES, COUNTRY_FLAGS, CATEGORIES } from "@/lib/format";

const searchSchema = z.object({
  q: z.string().optional(),
  category: z.string().optional(),
  country: z.string().optional(),
  sort: z.enum(["price-asc", "price-desc", "newest"]).optional(),
});

type BrowseSearch = z.infer<typeof searchSchema>;

const productsQuery = (s: BrowseSearch) =>
  queryOptions({
    queryKey: ["products", s],
    queryFn: () =>
      getProducts({
        data: {
          search: s.q,
          category: s.category,
          source_country: s.country,
          sort: s.sort,
        },
      }),
  });

export const Route = createFileRoute("/browse")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(productsQuery(deps)),
  head: () => ({
    meta: [
      { title: "Browse imports — Portlink Kenya" },
      {
        name: "description",
        content:
          "Search every phone, laptop, TV and motorbike Portlink Kenya imports, filtered by category and source country.",
      },
      { property: "og:title", content: "Browse imports — Portlink Kenya" },
      {
        property: "og:description",
        content: "Filter global electronics and motorbikes by category, country and price.",
      },
    ],
  }),
  component: Browse,
});

function Browse() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { data: products } = useSuspenseQuery(productsQuery(search));

  function set(patch: Partial<BrowseSearch>) {
    navigate({ to: "/browse", search: { ...search, ...patch } });
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight">Browse imports</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {products.length} product{products.length === 1 ? "" : "s"}
        {search.q ? ` matching “${search.q}”` : ""}
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={search.category ? "outline" : "default"}
          className="rounded-full"
          onClick={() => set({ category: undefined })}
        >
          All categories
        </Button>
        {CATEGORIES.map((c) => (
          <Button
            key={c.slug}
            size="sm"
            variant={search.category === c.slug ? "default" : "outline"}
            className="rounded-full"
            onClick={() => set({ category: c.slug })}
          >
            {c.label}
          </Button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={search.country ? "outline" : "secondary"}
          className="rounded-full"
          onClick={() => set({ country: undefined })}
        >
          All countries
        </Button>
        {Object.entries(COUNTRY_NAMES).map(([code, name]) => (
          <Button
            key={code}
            size="sm"
            variant={search.country === name ? "default" : "outline"}
            className="rounded-full"
            onClick={() => set({ country: name })}
          >
            {COUNTRY_FLAGS[code]} {name}
          </Button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {(
          [
            ["newest", "Newest"],
            ["price-asc", "Price: low to high"],
            ["price-desc", "Price: high to low"],
          ] as const
        ).map(([value, label]) => (
          <Button
            key={value}
            size="sm"
            variant={search.sort === value ? "default" : "ghost"}
            className="rounded-full"
            onClick={() => set({ sort: value })}
          >
            {label}
          </Button>
        ))}
      </div>

      {products.length === 0 ? (
        <p className="mt-16 text-center text-muted-foreground">
          No products match those filters yet.
        </p>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
