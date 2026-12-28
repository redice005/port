import type { Currency } from "./types";

// Approximate exchange rate used across the marketplace (USD -> KES).
export const KES_RATE = 129;

export function usdToCurrency(usd: number, currency: Currency): number {
  return currency === "KES" ? usd * KES_RATE : usd;
}

export function formatPrice(usd: number, currency: Currency): string {
  const value = usdToCurrency(usd, currency);
  if (currency === "KES") {
    return `KSh ${value.toLocaleString("en-KE", { maximumFractionDigits: 0 })}`;
  }
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatPriceParts(usd: number, currency: Currency) {
  const value = usdToCurrency(usd, currency);
  if (currency === "KES") {
    return {
      symbol: "KSh",
      amount: value.toLocaleString("en-KE", { maximumFractionDigits: 0 }),
    };
  }
  return {
    symbol: "$",
    amount: value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  };
}

export const COUNTRY_FLAGS: Record<string, string> = {
  us: "🇺🇸",
  kr: "🇰🇷",
  cn: "🇨🇳",
  jp: "🇯🇵",
  in: "🇮🇳",
  de: "🇩🇪",
};

export const COUNTRY_NAMES: Record<string, string> = {
  us: "United States",
  kr: "South Korea",
  cn: "China",
  jp: "Japan",
  in: "India",
  de: "Germany",
};

export const CATEGORIES = [
  { slug: "Electronics", label: "Electronics" },
  { slug: "Motorbikes", label: "Motorbikes" },
] as const;
