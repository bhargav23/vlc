import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Clock, Sparkles, Truck, Leaf } from "lucide-react";
import { Button } from "@/components/ui/button";
import heroImgDefault from "@/assets/hero.jpg";
import { activePromotionsQueryOptions, catalogQueryOptions, useCatalog } from "@/lib/catalog";
import { CategorySection } from "@/components/site/CategorySection";
import { FestivalSpecials } from "@/components/site/FestivalSpecials";
import { HeroSlider } from "@/components/site/HeroSlider";
import { resolveBanners, type HeroBanner } from "@/lib/banners";
import {
  SITE_SETTING_KEYS,
  siteSettingQueryOptions,
  useSiteSetting,
  DEFAULT_HERO_FIT,
  DEFAULT_HERO_POSITION,
} from "@/lib/site-settings";

// Shown when no banner has been uploaded, or all of them are hidden.
const DEFAULT_BANNER: HeroBanner = {
  id: "default",
  image_url: heroImgDefault,
  alt: "Freshly cut vegetables, leafy greens and a green health juice on a marble surface",
  link: null,
  fit: DEFAULT_HERO_FIT,
  position: DEFAULT_HERO_POSITION,
  visible: true,
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Fresh-Cut Vegetable Delivery | Velocity Kitchen" },
      { name: "description", content: "Spend less time in the kitchen. Order fresh-cut vegetables, ready-to-cook kits, and cold-pressed juices delivered twice daily. Free delivery above Rs 200/-." },
      { property: "og:title", content: "Fresh-Cut Vegetable Delivery | Velocity Kitchen" },
      { property: "og:description", content: "Spend less time in the kitchen. Order fresh-cut vegetables, ready-to-cook kits, and cold-pressed juices delivered twice daily. Free delivery above Rs 200/-." },
      { name: "twitter:title", content: "Fresh-Cut Vegetable Delivery | Velocity Kitchen" },
      { name: "twitter:description", content: "Spend less time in the kitchen. Order fresh-cut vegetables, ready-to-cook kits, and cold-pressed juices delivered twice daily. Free delivery above Rs 200/-." },
      { property: "og:url", content: "https://velocitykitchen.in/" },
      { property: "og:type", content: "website" },
    ],
    links: [
      { rel: "canonical", href: "https://velocitykitchen.in/" },
      { rel: "preload", as: "image", href: heroImgDefault, fetchpriority: "high" } as unknown as { rel: string; href: string },
    ],
  }),
  // Prefetch on the server so the HTML already contains the categories,
  // products and hero image. prefetchQuery never throws: if Supabase is slow
  // or down, the page still renders and the browser fetches as before.
  loader: async ({ context: { queryClient } }) => {
    await Promise.all([
      queryClient.prefetchQuery(catalogQueryOptions),
      queryClient.prefetchQuery(activePromotionsQueryOptions),
      queryClient.prefetchQuery(siteSettingQueryOptions(SITE_SETTING_KEYS.heroBanners)),
      queryClient.prefetchQuery(siteSettingQueryOptions(SITE_SETTING_KEYS.heroImage)),
      queryClient.prefetchQuery(siteSettingQueryOptions(SITE_SETTING_KEYS.heroFit)),
      queryClient.prefetchQuery(siteSettingQueryOptions(SITE_SETTING_KEYS.heroPosition)),
    ]);
  },
  component: Home,
});

function Home() {
  const { data: categories = [] } = useCatalog();
  const { data: bannersRaw } = useSiteSetting(SITE_SETTING_KEYS.heroBanners);
  const { data: heroImage } = useSiteSetting(SITE_SETTING_KEYS.heroImage);
  const { data: heroFit } = useSiteSetting(SITE_SETTING_KEYS.heroFit);
  const { data: heroPosition } = useSiteSetting(SITE_SETTING_KEYS.heroPosition);
  const visibleBanners = resolveBanners({
    banners: bannersRaw,
    heroImage,
    heroFit,
    heroPosition,
  }).filter((b) => b.visible);
  const banners = visibleBanners.length > 0 ? visibleBanners : [DEFAULT_BANNER];
  const featured = categories.find((c) => c.slug === "fresh-cuts") ?? categories[0];
  return (
    <div>
      <section className="bg-hero-gradient overflow-x-clip">
        <div className="mx-auto max-w-7xl px-4 pt-10 pb-12 sm:pt-16 sm:pb-20 grid lg:grid-cols-2 gap-10 items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-semibold">
              <Sparkles className="h-3.5 w-3.5" /> Cut fresh every morning
            </span>
            <h1 className="mt-4 text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.05]">
              Fresh-cut vegetables <span className="text-primary">delivered</span> across Bhimavaram
            </h1>
            <p className="mt-4 text-base sm:text-lg text-muted-foreground max-w-xl">
              Spend less time in the kitchen and more time living. Fresh-cut veggies,
              ready-to-cook kits, vibrant salads and cold-pressed juices — delivered twice a day.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-full gap-2">
                <Link to="/shop">Shop fresh <ArrowRight className="h-4 w-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full">
                <Link to="/subscriptions">View Subscriptions</Link>
              </Button>
            </div>
            <div className="mt-8 grid grid-cols-3 gap-3 max-w-md">
              {[
                { icon: Leaf, label: "100% Fresh" },
                { icon: Truck, label: "Twice-daily delivery" },
                { icon: Clock, label: "Cut to order" },
              ].map((f) => (
                <div key={f.label} className="rounded-xl bg-card border border-border p-3 text-center">
                  <f.icon className="h-5 w-5 mx-auto text-primary" />
                  <p className="text-xs font-medium mt-1.5">{f.label}</p>
                </div>
              ))}
            </div>
          </div>

          <HeroSlider banners={banners}>
            <div className="rounded-2xl bg-card border border-border shadow-[var(--shadow-soft)] p-3 flex items-center gap-3">
              <span className="h-10 w-10 rounded-full bg-primary/15 grid place-items-center text-primary">
                <Truck className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs text-muted-foreground">Free delivery</p>
                <p className="text-sm font-semibold">on orders above Rs 200/-</p>
              </div>
            </div>
          </HeroSlider>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 -mt-2 sm:mt-2">
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6 grid sm:grid-cols-3 gap-4 items-center">
          <div className="flex items-center gap-3">
            <span className="h-11 w-11 rounded-full bg-accent/20 grid place-items-center text-accent-foreground">
              <Clock className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Delivery Timings</p>
              <p className="text-base font-bold">Twice every day</p>
            </div>
          </div>
          <div className="rounded-xl bg-secondary/60 p-4 text-center">
            <p className="text-xs text-muted-foreground">Morning Slot</p>
            <p className="font-bold text-lg">6:00 AM – 8:00 AM</p>
          </div>
          <div className="rounded-xl bg-secondary/60 p-4 text-center">
            <p className="text-xs text-muted-foreground">Evening Slot</p>
            <p className="font-bold text-lg">5:00 PM – 8:00 PM</p>
          </div>
        </div>
      </section>

      <FestivalSpecials />

      <section className="mx-auto max-w-7xl px-4 mt-16">
        <h2 className="text-2xl sm:text-3xl font-bold">Shop by category</h2>
        <p className="text-muted-foreground text-sm mt-1">Everything fresh, organised the way you cook.</p>
        <div className="mt-5 grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3">
          {categories.map((c, i) => {
            const colors = ["bg-primary/10 text-primary", "bg-accent/20 text-accent-foreground", "bg-tomato/15 text-tomato", "bg-secondary text-secondary-foreground"];
            const emojis = ["🥘", "🥕", "🥤", "🌶️"];
            return (
              <Link key={c.id} to="/shop" hash={c.slug} className="group flex items-center gap-2.5 rounded-xl border border-border bg-card p-2.5 sm:p-3 hover:shadow-[var(--shadow-soft)] hover:border-primary/40 transition-all">
                <span aria-hidden className={`h-10 w-10 shrink-0 rounded-lg grid place-items-center text-xl ${colors[i % 4]}`}>{emojis[i % 4]}</span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold leading-tight">{c.title}</h3>
                  {c.description && <p className="hidden md:line-clamp-2 text-xs leading-snug text-muted-foreground mt-0.5">{c.description}</p>}
                </div>
                <ArrowRight aria-hidden className="hidden sm:block h-4 w-4 shrink-0 text-primary group-hover:translate-x-0.5 transition-transform" />
              </Link>
            );
          })}
        </div>
      </section>

      {featured && (
        <section className="mx-auto max-w-7xl px-4 mt-20">
          <CategorySection category={featured} />
          <div className="mt-8 text-center">
            <Button asChild size="lg" variant="outline" className="rounded-full">
              <Link to="/shop">View full menu <ArrowRight className="h-4 w-4 ml-1" /></Link>
            </Button>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-4 mt-20 mb-16">
        <div className="rounded-3xl bg-band text-primary-foreground p-8 sm:p-12 text-center relative overflow-hidden">
          <Sparkles className="absolute top-4 right-6 h-8 w-8 opacity-30" />
          <h2 className="text-2xl sm:text-3xl font-bold">Save more with Prepaid Subscriptions</h2>
          <p className="mt-2 text-primary-foreground/90 max-w-xl mx-auto">Top up your wallet and get up to 20% extra value plus free delivery.</p>
          <Button asChild size="lg" variant="secondary" className="mt-5 rounded-full">
            <Link to="/subscriptions">See offers <ArrowRight className="h-4 w-4 ml-1" /></Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
