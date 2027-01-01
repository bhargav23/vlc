import { useRef, useState, type ChangeEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Pencil, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import {
  LEGACY_BANNER_ID,
  loadBannersForAdmin,
  updateBanners,
  type HeroBanner,
} from "@/lib/banners";
import { logger } from "@/lib/logger";
import { DEFAULT_HERO_FIT, DEFAULT_HERO_POSITION, SITE_SETTING_KEYS } from "@/lib/site-settings";
import { BannerEditDialog } from "./BannerEditDialog";
import { useBannerLinks } from "./banner-links";

const BUCKET = "product-images";
const MAX_BYTES = 5 * 1024 * 1024;
const QUERY_KEY = ["admin", "hero_banners"];

function storagePath(url: string): string | null {
  const marker = `/${BUCKET}/`;
  const i = url.indexOf(marker);
  const path = i === -1 ? null : url.slice(i + marker.length);
  return path?.startsWith("site/") ? path : null;
}

export function BannerManager() {
  const qc = useQueryClient();
  const {
    data: banners,
    isError,
    refetch,
  } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: loadBannersForAdmin,
  });
  const { labelFor } = useBannerLinks();
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<HeroBanner | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const save = async (change: (current: HeroBanner[]) => HeroBanner[], message: string) => {
    setBusy(true);
    try {
      qc.setQueryData(QUERY_KEY, await updateBanners(change));
      void qc.invalidateQueries({ queryKey: ["site_settings"] });
      toast.success(message);
      return true;
    } catch (error) {
      logger.error("[admin.banners] save:", error);
      toast.error("Could not save. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const onFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    const accepted = files.filter((f) => {
      if (!f.type.startsWith("image/")) toast.error(`${f.name} is not an image`);
      else if (f.size > MAX_BYTES) toast.error(`${f.name} is over 5 MB`);
      else return true;
      return false;
    });
    if (accepted.length === 0) return;

    setBusy(true);
    const paths: string[] = [];
    for (const file of accepted) {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `site/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type,
      });
      if (error) {
        logger.error("[admin.banners] upload:", error);
        toast.error(`Could not upload ${file.name}`);
      } else {
        paths.push(path);
      }
    }
    if (paths.length === 0) return setBusy(false);

    const added = paths.map<HeroBanner>((path) => ({
      id: crypto.randomUUID(),
      image_url: supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl,
      alt: "",
      link: null,
      fit: DEFAULT_HERO_FIT,
      position: DEFAULT_HERO_POSITION,
      visible: true,
    }));
    const ok = await save(
      (current) => [...current, ...added],
      added.length === 1 ? "Banner added" : `${added.length} banners added`,
    );
    if (!ok) await supabase.storage.from(BUCKET).remove(paths);
  };

  const patch = (id: string, values: Partial<HeroBanner>, message: string) =>
    save((current) => current.map((b) => (b.id === id ? { ...b, ...values } : b)), message);

  const move = (id: string, step: -1 | 1) =>
    save((current) => {
      const from = current.findIndex((b) => b.id === id);
      const to = from + step;
      if (from === -1 || to < 0 || to >= current.length) return current;
      const next = [...current];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    }, "Order saved");

  const remove = async (banner: HeroBanner) => {
    if (!confirm("Delete this banner? This cannot be undone.")) return;
    const ok = await save((current) => current.filter((b) => b.id !== banner.id), "Banner deleted");
    if (!ok) return;
    if (banner.id === LEGACY_BANNER_ID) {
      // The old single-image setting points at the file that is about to go.
      const { error } = await supabase
        .from("site_settings")
        .update({ value: null })
        .eq("key", SITE_SETTING_KEYS.heroImage);
      if (error) return logger.error("[admin.banners] clear old hero:", error);
    }
    const path = storagePath(banner.image_url);
    if (!path) return;
    const { error } = await supabase.storage.from(BUCKET).remove([path]);
    if (error) logger.error("[admin.banners] remove file:", error);
  };

  const visibleCount = banners?.filter((b) => b.visible).length ?? 0;

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Homepage banners</h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-md">
            Banners slide in this order. Best size: 1600 × 1200 px (4:3), up to 5 MB each.
          </p>
        </div>
        <Button
          className="rounded-full gap-2"
          disabled={busy || !banners}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="h-4 w-4" /> {busy ? "Saving…" : "Add banners"}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          aria-label="Choose banner images"
          onChange={(e) => void onFiles(e)}
        />
      </div>

      {isError && !banners && (
        <div className="mt-5 text-sm">
          <p>Could not load the banners.</p>
          <Button variant="outline" size="sm" className="mt-2" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      )}

      {banners && visibleCount === 0 && (
        <p className="mt-5 rounded-xl bg-secondary/60 p-4 text-sm text-muted-foreground">
          No banner is showing, so the homepage uses the default vegetable photo.
        </p>
      )}

      {banners && banners.length > 0 && (
        <ol className="mt-5 divide-y divide-border rounded-xl border border-border">
          {banners.map((b, i) => (
            <li key={b.id} className="flex flex-wrap items-center gap-3 p-3">
              <img
                src={b.image_url}
                alt=""
                className={`aspect-[4/3] w-28 rounded-lg bg-secondary/60 ring-1 ring-border ${b.visible ? "" : "opacity-40"}`}
                style={{ objectFit: b.fit, objectPosition: b.position }}
              />
              <div className="min-w-32 flex-1">
                <p className="text-sm font-semibold">{b.alt || `Banner ${i + 1}`}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {b.link ? `Opens ${labelFor(b.link)}` : "No link"}
                </p>
                <label className="mt-2 inline-flex items-center gap-2 text-xs font-medium">
                  <Switch
                    checked={b.visible}
                    disabled={busy}
                    onCheckedChange={(visible) =>
                      void patch(b.id, { visible }, visible ? "Banner is showing" : "Banner hidden")
                    }
                  />
                  {b.visible ? "Showing" : "Hidden"}
                </label>
              </div>
              <div className="flex items-center">
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Move banner ${i + 1} up`}
                  disabled={busy || i === 0}
                  onClick={() => void move(b.id, -1)}
                >
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Move banner ${i + 1} down`}
                  disabled={busy || i === banners.length - 1}
                  onClick={() => void move(b.id, 1)}
                >
                  <ArrowDown className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Edit banner ${i + 1}`}
                  disabled={busy}
                  onClick={() => setEditing(b)}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Delete banner ${i + 1}`}
                  disabled={busy}
                  onClick={() => void remove(b)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}

      {editing && (
        <BannerEditDialog
          banner={editing}
          busy={busy}
          onClose={() => setEditing(null)}
          onSave={async (values) => {
            if (await patch(editing.id, values, "Banner saved")) setEditing(null);
          }}
        />
      )}
    </section>
  );
}
