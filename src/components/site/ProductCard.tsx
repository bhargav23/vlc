import { Link } from "@tanstack/react-router";
import { isLocked, type Product } from "@/lib/products";
import { AddToCart } from "./AddToCart";

export function ProductCard({ product }: { product: Product }) {
  const onSale = !!product.promo;
  const locked = isLocked(product);

  return (
    <div className={`group relative rounded-2xl border border-border bg-card p-3 sm:p-4 shadow-[var(--shadow-soft)] transition-all ${locked ? "opacity-70" : "hover:shadow-[var(--shadow-pop)] hover:-translate-y-0.5"}`}>
      {onSale ? (
        <span className="pointer-events-none absolute top-3 right-3 z-10 text-[10px] font-bold uppercase tracking-wide bg-tomato text-white px-2 py-1 rounded-full">
          {product.promo!.discount_label}
        </span>
      ) : product.tag ? (
        <span className="pointer-events-none absolute top-3 right-3 z-10 text-[10px] font-semibold uppercase tracking-wide bg-accent text-accent-foreground px-2 py-1 rounded-full">
          {product.tag}
        </span>
      ) : null}
      {product.is_exclusive && (
        <span className="pointer-events-none absolute top-3 left-3 z-10 text-[10px] font-bold uppercase tracking-wide bg-card text-primary px-2 py-1 rounded-full">
          Exclusive
        </span>
      )}
      <div className="aspect-square rounded-xl bg-secondary/60 overflow-hidden grid place-items-center text-6xl mb-3 group-hover:scale-[1.03] transition-transform">
        {product.image_url ? (
          <img src={product.image_url} alt={product.name} loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <span role="img" aria-label={product.name}>{product.emoji}</span>
        )}
      </div>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {/* The padding leaves room for Telugu letters that hang below the line. */}
          <h3 className="font-semibold text-sm leading-normal pb-1 -mb-1 truncate">
            {/* The ::after stretches this one link over the whole card. */}
            <Link
              to="/product/$id"
              params={{ id: product.id }}
              className="focus-visible:outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              {product.name}
            </Link>
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">{product.unit}</p>
        </div>
        <div className="text-right whitespace-nowrap">
          {onSale ? (
            <>
              <span className="block text-[11px] text-muted-foreground line-through leading-none">Rs {product.original_price}</span>
              <span className="font-bold text-sm text-tomato">Rs {product.price}</span>
            </>
          ) : (
            <span className="font-bold text-sm">Rs {product.price}</span>
          )}
        </div>
      </div>
      {/* Above the stretched link, so these buttons don't open the item page. */}
      <div className="relative z-10 mt-3">
        <AddToCart product={product} />
      </div>
    </div>
  );
}
