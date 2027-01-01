import { z } from "zod";
import {
  DEFAULT_HERO_FIT,
  DEFAULT_HERO_POSITION,
  SITE_SETTING_KEYS,
  type HeroFit,
} from "@/lib/site-settings";
import { supabase } from "@/integrations/supabase/client";

// Homepage banners are stored as one JSON list in site_settings
// (key "hero_banners"), so they need no database migration and reuse that
// table's existing rules: anyone can read, only admins can write.

const bannerSchema = z.object({
  id: z.string().min(1),
  image_url: z.string().min(1),
  alt: z.string().catch(""),
  // Internal paths only ("/shop#pickles"), never "//other-site" or "javascript:".
  link: z
    .string()
    .regex(/^\/(?!\/)/)
    .nullable()
    .catch(null),
  fit: z.enum(["cover", "contain"]).catch(DEFAULT_HERO_FIT),
  position: z.string().catch(DEFAULT_HERO_POSITION),
  visible: z.boolean().catch(true),
});

export type HeroBanner = z.infer<typeof bannerSchema>;

export const LEGACY_BANNER_ID = "original-hero";

/** Returns null when banners were never set up, and [] when all were removed. */
export function parseBanners(raw: string | null | undefined): HeroBanner[] | null {
  if (!raw) return null;
  try {
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return null;
    return list.flatMap((item) => {
      const parsed = bannerSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    });
  } catch {
    return null;
  }
}

type RawBannerSettings = {
  banners: string | null | undefined;
  heroImage: string | null | undefined;
  heroFit: string | null | undefined;
  heroPosition: string | null | undefined;
};

/** Until banners are set up, the single hero image from before is the only banner. */
export function resolveBanners(raw: RawBannerSettings): HeroBanner[] {
  const saved = parseBanners(raw.banners);
  if (saved) return saved;
  if (!raw.heroImage) return [];
  const fit: HeroFit = raw.heroFit === "contain" ? "contain" : DEFAULT_HERO_FIT;
  return [
    {
      id: LEGACY_BANNER_ID,
      image_url: raw.heroImage,
      alt: "",
      link: null,
      fit,
      position: raw.heroPosition || DEFAULT_HERO_POSITION,
      visible: true,
    },
  ];
}

/**
 * Admin read. Unlike useSiteSetting this throws on failure: treating a failed
 * read as "no banners" would let the next save wipe the real list.
 */
export async function loadBannersForAdmin(): Promise<HeroBanner[]> {
  const { data, error } = await supabase
    .from("site_settings")
    .select("key, value")
    .in("key", Object.values(SITE_SETTING_KEYS));
  if (error) throw error;
  const value = (key: string) => data?.find((row) => row.key === key)?.value;
  return resolveBanners({
    banners: value(SITE_SETTING_KEYS.heroBanners),
    heroImage: value(SITE_SETTING_KEYS.heroImage),
    heroFit: value(SITE_SETTING_KEYS.heroFit),
    heroPosition: value(SITE_SETTING_KEYS.heroPosition),
  });
}

/** Applies a change to the latest saved list, so a stale browser tab can't undo other edits. */
export async function updateBanners(
  change: (current: HeroBanner[]) => HeroBanner[],
): Promise<HeroBanner[]> {
  const next = change(await loadBannersForAdmin());
  const { error } = await supabase
    .from("site_settings")
    .upsert(
      { key: SITE_SETTING_KEYS.heroBanners, value: JSON.stringify(next) },
      { onConflict: "key" },
    );
  if (error) throw error;
  return next;
}
