import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { Product, ProductFilters, Review } from "./types";

function publishableClient() {
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

type ProductQuery = ReturnType<ReturnType<ReturnType<typeof publishableClient>["from"]>["select"]>;

function applyFilters<Q extends ProductQuery>(query: Q, filters: ProductFilters): Q {
  let q = query as ProductQuery;
  if (filters.category) q = q.eq("category", filters.category);
  if (filters.source_country) q = q.eq("source_country", filters.source_country);
  if (filters.brand) q = q.eq("brand", filters.brand);
  if (filters.search) {
    const s = `%${filters.search}%`;
    q = q.or(`name.ilike.${s},brand.ilike.${s},description.ilike.${s}`);
  }
  return q as Q;
}

export async function fetchProducts(filters: ProductFilters = {}): Promise<Product[]> {
  const client = publishableClient();
  let query = applyFilters(client.from("products").select("*"), filters);
  if (filters.sort === "price-asc") query = query.order("price_usd", { ascending: true });
  else if (filters.sort === "price-desc") query = query.order("price_usd", { ascending: false });
  else query = query.order("created_at", { ascending: false });
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as Product[];
}

export async function fetchProduct(id: string): Promise<Product | null> {
  const client = publishableClient();
  const { data, error } = await client.from("products").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Product) ?? null;
}

export async function fetchFeaturedProducts(limit = 8): Promise<Product[]> {
  const client = publishableClient();
  const { data, error } = await client
    .from("products")
    .select("*")
    .order("discount_percent", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as Product[];
}

export async function fetchDistinctValues(column: string): Promise<string[]> {
  const client = publishableClient();
  const { data, error } = await client.from("products").select(column);
  if (error) throw new Error(error.message);
  const set = new Set<string>();
  (data ?? []).forEach((row) => {
    const v = (row as unknown as Record<string, unknown>)[column];
    if (typeof v === "string" && v) set.add(v);
  });
  return Array.from(set).sort();
}

export async function fetchReviews(productId: string): Promise<Review[]> {
  const client = publishableClient();
  const { data, error } = await client
    .from("reviews")
    .select("*")
    .eq("product_id", productId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Review[];
}
