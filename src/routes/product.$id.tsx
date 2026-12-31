import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, Clock, ShoppingCart, Truck } from "lucide-react";
import { AddToCart } from "@/components/site/AddToCart";
import { ProductCard } from "@/components/site/ProductCard";
import { Button } from "@/components/ui/button";
import { FREE_DELIVERY_THRESHOLD, useCart } from "@/lib/cart";
import { catalogQueryOptions, useCatalog } from "@/lib/catalog";
import { isLocked, type Category } from "@/lib/products";

const SITE = "https://velocitykitchen.in";
const RELATED_COUNT = 4;

function findProduct(categories: Category[], id: string) {
  for (const category of categories)
    for (const group of category.groups) {
      const product = group.products.find((p) => p.id === id);
      if (product) return { product, group, category };
    }
  return null;
}

export const Route = createFileRoute("/product/$id")({
  loader: async ({ context: { queryClient }, params }) => {
    const found = findProduct(await queryClient.ensureQueryData(catalogQueryOptions), params.id);
    if (!found) throw notFound();
    const { title, description } = found.category;
    return { product: found.product, categoryTitle: title, categoryNote: description };
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return {};
    const { product, categoryTitle } = loaderData;
    const url = `${SITE}/product/${params.id}`;
    const title = `${product.name} | Velocity Kitchen`;
    const description = `Order ${product.name} (${product.unit}) for Rs ${product.price} from Velocity Kitchen, Bhimavaram. ${categoryTitle} delivered twice daily.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:type", content: "product" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        ...(product.image_url
          ? [
              { property: "og:image", content: product.image_url },
              { name: "twitter:image", content: product.image_url },
            ]
          : []),
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Product",
            name: product.name,
            category: categoryTitle,
            ...(product.image_url && { image: product.image_url }),
            offers: {
              "@type": "Offer",
              url,
              price: product.price,
              priceCurrency: "INR",
              availability: `https://schema.org/${isLocked(product) ? "OutOfStock" : "InStock"}`,
            },
          }).replace(/</g, "\\u003c"),
        },
      ],
    };
  },
  component: ProductPage,
});

const offerEnd = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "long",
  timeZone: "Asia/Kolkata",
});

function ProductPage() {
  const { id } = Route.useParams();
  const loaded = Route.useLoaderData();
  const { data: categories = [] } = useCatalog();
  const { count } = useCart();
  const found = findProduct(categories, id);
  const product = found?.product ?? loaded.product;
  const promo = product.promo;

  // Same group first (other veg pickles), then the rest of the category.
  const related = found
    ? [found.group, ...found.category.groups.filter((g) => g.id !== found.group.id)]
        .flatMap((g) => g.products)
        .filter((p) => p.id !== id)
        .slice(0, RELATED_COUNT)
    : [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-10">
      <Link
        to="/shop"
        hash={found?.category.slug}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> {loaded.categoryTitle}
      </Link>

      <div className="mt-4 grid gap-6 md:grid-cols-2 md:gap-10">
        <div className="relative aspect-square overflow-hidden rounded-3xl border border-border bg-secondary/60 grid place-items-center text-9xl">
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.name}
              fetchPriority="high"
              className="h-full w-full object-cover"
            />
          ) : (
            <span role="img" aria-label={product.name}>
              {product.emoji}
            </span>
          )}
          {promo && (
            <span className="absolute right-4 top-4 rounded-full bg-tomato px-3 py-1.5 text-sm font-bold text-white">
              {promo.discount_label}
            </span>
          )}
        </div>

        <div className="md:py-4">
          {product.is_exclusive && (
            <span className="mb-3 inline-block rounded-full bg-primary/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-primary">
              Exclusive
            </span>
          )}
          <h1 className="text-2xl font-extrabold leading-snug sm:text-4xl">{product.name}</h1>
          <p className="mt-2 text-muted-foreground">{product.unit}</p>

          <p className="mt-5 flex items-baseline gap-3">
            <span className={`text-3xl font-extrabold ${promo ? "text-tomato" : ""}`}>
              Rs {product.price}
            </span>
            {promo && (
              <span className="text-lg text-muted-foreground line-through">
                Rs {product.original_price}
              </span>
            )}
          </p>
          {promo && (
            <p className="mt-1 text-sm text-muted-foreground">
              {promo.promotion_name}, until {offerEnd.format(new Date(promo.ends_at))}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="w-52">
              <AddToCart product={product} size="lg" />
            </div>
            {count > 0 && (
              <Button asChild size="lg" variant="outline" className="rounded-full gap-2">
                <Link to="/checkout">
                  <ShoppingCart className="h-4 w-4" /> View cart
                </Link>
              </Button>
            )}
          </div>

          {loaded.categoryNote && (
            <p className="mt-6 rounded-xl bg-secondary/60 px-4 py-3 text-sm">
              {loaded.categoryNote}
            </p>
          )}

          <ul className="mt-6 space-y-3 border-t border-border pt-6 text-sm">
            <li className="flex items-center gap-3">
              <Clock className="h-5 w-5 shrink-0 text-primary" /> Delivered 6–8 AM and 5–8 PM, every
              day
            </li>
            <li className="flex items-center gap-3">
              <Truck className="h-5 w-5 shrink-0 text-primary" /> Free delivery on orders above Rs{" "}
              {FREE_DELIVERY_THRESHOLD}
            </li>
          </ul>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-14">
          <h2 className="text-xl font-bold sm:text-2xl">More from {loaded.categoryTitle}</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
