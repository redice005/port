import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  fetchProducts,
  fetchProduct,
  fetchFeaturedProducts,
  fetchDistinctValues,
  fetchReviews,
} from "./products.server";
import type { ProductFilters } from "./types";

export const getProducts = createServerFn({ method: "GET" })
  .inputValidator((data) =>
    z
      .object({
        category: z.string().optional(),
        source_country: z.string().optional(),
        brand: z.string().optional(),
        search: z.string().optional(),
        sort: z.enum(["price-asc", "price-desc", "newest"]).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    return fetchProducts(data as ProductFilters);
  });

export const getProduct = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ id: z.string() }).parse(data))
  .handler(async ({ data }) => {
    return fetchProduct(data.id);
  });

export const getFeaturedProducts = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ limit: z.number().optional() }).parse(data))
  .handler(async ({ data }) => {
    return fetchFeaturedProducts(data.limit ?? 8);
  });

export const getDistinctValues = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ column: z.string() }).parse(data))
  .handler(async ({ data }) => {
    return fetchDistinctValues(data.column);
  });

export const getReviews = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ productId: z.string() }).parse(data))
  .handler(async ({ data }) => {
    return fetchReviews(data.productId);
  });
