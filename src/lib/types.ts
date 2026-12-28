export type Currency = "USD" | "KES";

export type Product = {
  id: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  source_country: string;
  country_code: string;
  price_usd: number;
  discount_percent: number;
  stock: number;
  images: string[];
  description: string;
  delivery_days: number;
  created_at: string;
};

export type Order = {
  id: string;
  user_id: string;
  product_id: string;
  product_name?: string;
  product_image?: string;
  quantity: number;
  unit_price_usd: number;
  total_usd: number;
  deposit_usd: number;
  balance_usd: number;
  currency: string;
  status: string;
  delivery_days: number;
  cancelled_at: string | null;
  created_at: string;
  full_name?: string;
  phone?: string;
  delivery_location?: string;
  notes?: string;
  payment_status?: string;
  mpesa_receipt?: string | null;
  deposit_kes?: number | null;
};

export type Review = {
  id: string;
  product_id: string;
  user_id: string;
  author_name: string;
  rating: number;
  comment: string;
  created_at: string;
};

export type ProductFilters = {
  category?: string;
  source_country?: string;
  brand?: string;
  search?: string;
  sort?: "price-asc" | "price-desc" | "newest";
};
