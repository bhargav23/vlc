import { useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCatalog, useActivePromotions } from "@/lib/catalog";
import { ProductCard } from "./ProductCard";
import type { ActivePromotion, Product } from "@/lib/products";

const INITIAL_COUNT = 8;

/** One section per live promotion, so different offers are never mixed together. */
export function FestivalSpecials() {
  const { data: promos = [] } = useActivePromotions();
  const { data: categories = [] } = useCatalog();

  // Grouped by the promotion that sets the product's price. A product added to
  // two live promotions therefore shows once, under the offer it is sold at.
  const productsByPromo = useMemo(() => {
    const map = new Map<string, Product[]>();
    for (const c of categories)
      for (const g of c.groups)
        for (const p of g.products) {
          if (!p.promo) continue;
          const list = map.get(p.promo.promotion_id);
          if (list) list.push(p);
          else map.set(p.promo.promotion_id, [p]);
        }
    return map;
  }, [categories]);

  return (
    <>
      {promos.map((promo) => {
        const products = productsByPromo.get(promo.id);
        return products ? (
          <PromotionSection key={promo.id} promo={promo} products={products} />
        ) : null;
      })}
    </>
  );
}

function PromotionSection({ promo, products }: { promo: ActivePromotion; products: Product[] }) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? products : products.slice(0, INITIAL_COUNT);
  const headingId = `promo-${promo.id}`;

  return (
    <section aria-labelledby={headingId} className="mx-auto max-w-7xl px-4 mt-10">
      <div className="rounded-3xl border border-border bg-gradient-to-br from-accent/30 via-card to-card p-5 sm:p-8">
        <div className="mb-5">
          <span className="inline-flex items-center gap-2 rounded-full bg-tomato/15 text-tomato px-3 py-1 text-xs font-bold uppercase tracking-wide">
            <Sparkles className="h-3.5 w-3.5" /> Festival Specials
          </span>
          <h2 id={headingId} className="mt-3 text-2xl sm:text-3xl font-extrabold">
            {promo.name}
          </h2>
          {promo.description && (
            <p className="text-muted-foreground text-sm mt-1 max-w-xl">{promo.description}</p>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {shown.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
        {products.length > INITIAL_COUNT && !showAll && (
          <div className="mt-6 text-center">
            <Button variant="outline" className="rounded-full" onClick={() => setShowAll(true)}>
              Show all {products.length} offers
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
