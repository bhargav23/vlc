import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import type { HeroBanner } from "@/lib/banners";
import { cn } from "@/lib/utils";

const AUTOPLAY_MS = 5000;

/**
 * Homepage banner slider. `children` sits in the row below the banner, next to
 * the arrows and dots, so nothing ever covers the banner artwork.
 */
export function HeroSlider({ banners, children }: { banners: HeroBanner[]; children?: ReactNode }) {
  const many = banners.length > 1;
  const [viewportRef, api] = useEmblaCarousel({ loop: true, active: many });
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
  }, []);

  useEffect(() => {
    if (!api) return;
    const onSelect = () => setSelected(api.selectedScrollSnap());
    onSelect();
    api.on("select", onSelect).on("reInit", onSelect);
    return () => {
      api.off("select", onSelect).off("reInit", onSelect);
    };
  }, [api]);

  // `selected` is a dependency so that each slide, however it was reached,
  // stays up for the full time.
  useEffect(() => {
    if (!api || !many || !playing || held) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) api.scrollNext();
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [api, many, playing, held, selected]);

  const prev = useCallback(() => api?.scrollPrev(), [api]);
  const next = useCallback(() => api?.scrollNext(), [api]);

  const controlClass =
    "h-9 w-9 shrink-0 rounded-full border border-border bg-card grid place-items-center text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div
      className="min-w-0"
      {...(many && {
        role: "region",
        "aria-roledescription": "carousel",
        "aria-label": "Offers and announcements",
      })}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={(e) => e.target.matches(":focus-visible") && setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div
        ref={viewportRef}
        className="rounded-3xl overflow-hidden shadow-[var(--shadow-pop)] ring-1 ring-border bg-secondary/40"
      >
        <div className="flex touch-pan-y">
          {banners.map((banner, i) => (
            <div
              key={banner.id}
              className="min-w-0 shrink-0 grow-0 basis-full aspect-[4/3]"
              {...(many && {
                role: "group",
                "aria-roledescription": "slide",
                "aria-label": `${i + 1} of ${banners.length}`,
                inert: i !== selected,
              })}
            >
              <BannerImage banner={banner} first={i === 0} />
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        {children}
        {many && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={prev}
              aria-label="Previous banner"
              className={controlClass}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center">
              {banners.map((banner, i) => (
                <button
                  key={banner.id}
                  type="button"
                  onClick={() => api?.scrollTo(i)}
                  aria-label={`Show banner ${i + 1}`}
                  aria-current={i === selected}
                  className="h-9 px-1 grid place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span
                    className={cn(
                      "block h-2 rounded-full transition-all",
                      i === selected ? "w-6 bg-primary" : "w-2 bg-primary/30",
                    )}
                  />
                </button>
              ))}
            </div>
            <button type="button" onClick={next} aria-label="Next banner" className={controlClass}>
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? "Pause banners" : "Play banners"}
              className={controlClass}
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function BannerImage({ banner, first }: { banner: HeroBanner; first: boolean }) {
  const image = (
    <img
      src={banner.image_url}
      alt={banner.alt || "Velocity Kitchen banner"}
      width={1600}
      height={1200}
      loading={first ? "eager" : "lazy"}
      fetchPriority={first ? "high" : "auto"}
      decoding="async"
      draggable={false}
      className="h-full w-full"
      style={{ objectFit: banner.fit, objectPosition: banner.position }}
    />
  );
  if (!banner.link) return image;

  const [path, ...hash] = banner.link.split("#");
  return (
    <Link
      to={path as "/shop"}
      hash={hash.join("#") || undefined}
      draggable={false}
      className="block h-full w-full"
    >
      {image}
    </Link>
  );
}
