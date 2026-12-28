import { Link } from "@tanstack/react-router";
import { Truck } from "lucide-react";
import type { Product } from "@/lib/types";
import { COUNTRY_FLAGS, formatPrice } from "@/lib/format";
import { useCurrency } from "@/lib/currency-context";
import { Badge } from "@/components/ui/badge";

export function ProductCard({ product }: { product: Product }) {
  const { currency } = useCurrency();
  const discounted = product.price_usd * (1 - product.discount_percent / 100);

  return (
    <Link
      to="/product/$id"
      params={{ id: product.id }}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all hover:-translate-y-0.5 hover:shadow-[var(--shadow-card)]"
    >
      <div className="relative aspect-4/3 overflow-hidden bg-secondary">
        <img
          src={product.images[0] ?? "/placeholder.svg"}
          alt={product.name}
          loading="lazy"
          className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        {product.discount_percent > 0 && (
          <Badge className="absolute left-3 top-3 rounded-full bg-accent text-accent-foreground">
            -{product.discount_percent}%
          </Badge>
        )}
        <span className="absolute right-3 top-3 rounded-full bg-background/90 px-2 py-1 text-xs font-medium">
          {COUNTRY_FLAGS[product.country_code] ?? "🌍"} {product.source_country}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {product.brand}
        </span>
        <h3 className="line-clamp-2 text-sm font-semibold text-foreground">{product.name}</h3>
        <div className="mt-auto pt-3">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-price">{formatPrice(discounted, currency)}</span>
            {product.discount_percent > 0 && (
              <span className="text-xs text-muted-foreground line-through">
                {formatPrice(product.price_usd, currency)}
              </span>
            )}
          </div>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            <Truck className="size-3.5" /> Free shipping · {product.delivery_days} days
          </p>
        </div>
      </div>
    </Link>
  );
}
