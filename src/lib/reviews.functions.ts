import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { fetchReviews } from "./products.server";
import type { Review } from "./types";

export const getReviewsFn = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ productId: z.string() }).parse(data))
  .handler(async ({ data }) => {
    return fetchReviews(data.productId);
  });

export const addReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        product_id: z.string(),
        rating: z.number().int().min(1).max(5),
        comment: z.string().min(3).max(1000),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle();
    const authorName = (profile?.full_name as string) || "Customer";
    const insert = {
      product_id: data.product_id,
      user_id: userId,
      author_name: authorName,
      rating: data.rating,
      comment: data.comment,
    };
    const { data: row, error } = await supabase
      .from("reviews")
      .insert(insert)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row as Review;
  });
