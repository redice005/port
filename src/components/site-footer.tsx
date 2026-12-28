import { Link } from "@tanstack/react-router";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-border bg-secondary/50">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 md:grid-cols-4">
        <div>
          <div className="flex items-center gap-2 font-bold">
            <span className="grid size-8 place-items-center rounded-xl bg-primary text-primary-foreground">
              P
            </span>
            Portlink Kenya
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Order genuine electronics and motorbikes from trusted source countries, delivered to your
            door in Kenya.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-semibold">Shop</h3>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>
              <Link to="/category/$category" params={{ category: "Electronics" }}>
                Electronics
              </Link>
            </li>
            <li>
              <Link to="/category/$category" params={{ category: "Motorbikes" }}>
                Motorbikes
              </Link>
            </li>
            <li>
              <Link to="/browse">All products</Link>
            </li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold">Support</h3>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>
              <Link to="/track">Track an order</Link>
            </li>
            <li>
              <Link to="/orders">My orders</Link>
            </li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold">How it works</h3>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>40% deposit to book</li>
            <li>Free shipping to Kenya</li>
            <li>60% balance on delivery</li>
            <li>Free cancellation within 3 days</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border py-5 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Portlink Kenya. All rights reserved.
      </div>
    </footer>
  );
}
