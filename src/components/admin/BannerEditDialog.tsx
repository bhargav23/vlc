import { useState, type MouseEvent } from "react";
import { Crop, Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { HeroBanner } from "@/lib/banners";
import { cn } from "@/lib/utils";
import { useBannerLinks } from "./banner-links";

const NO_LINK = "none";

function parsePosition(raw: string): { x: number; y: number } {
  const [x, y] = raw.split(/\s+/).map((part) => parseFloat(part));
  const clamp = (n: number) => (Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 50);
  return { x: clamp(x), y: clamp(y) };
}

type Values = Pick<HeroBanner, "alt" | "link" | "fit" | "position">;

export function BannerEditDialog({
  banner,
  busy,
  onClose,
  onSave,
}: {
  banner: HeroBanner;
  busy: boolean;
  onClose: () => void;
  onSave: (values: Values) => void | Promise<void>;
}) {
  const { options, labelFor } = useBannerLinks();
  const [alt, setAlt] = useState(banner.alt);
  const [link, setLink] = useState(banner.link);
  const [fit, setFit] = useState(banner.fit);
  const [pos, setPos] = useState(() => parsePosition(banner.position));
  const position = `${Math.round(pos.x)}% ${Math.round(pos.y)}%`;

  const pickFocus = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setPos({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    });
  };

  // Keep a link to a since-deleted category visible instead of showing a blank field.
  const linkOptions =
    link && !options.some((o) => o.value === link)
      ? [...options, { value: link, label: labelFor(link) }]
      : options;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit banner</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <div
              onClick={fit === "cover" ? pickFocus : undefined}
              className={cn(
                "relative aspect-[4/3] overflow-hidden rounded-2xl bg-secondary/60 ring-1 ring-border",
                fit === "cover" && "cursor-crosshair",
              )}
            >
              <img
                src={banner.image_url}
                alt="Banner preview"
                draggable={false}
                className="pointer-events-none h-full w-full select-none"
                style={{ objectFit: fit, objectPosition: position }}
              />
              {fit === "cover" && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-md ring-2 ring-white"
                  style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                />
              )}
            </div>
            <div className="mt-3 inline-flex rounded-full border border-border bg-secondary/40 p-1">
              {(
                [
                  { value: "cover", label: "Fill (crop)", icon: Crop },
                  { value: "contain", label: "Fit (show all)", icon: Maximize2 },
                ] as const
              ).map((o) => (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={fit === o.value}
                  onClick={() => setFit(o.value)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors",
                    fit === o.value
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <o.icon className="h-3.5 w-3.5" /> {o.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {fit === "cover"
                ? "Fills the frame. Tap the part of the picture that must stay in view."
                : "Shows the whole picture, with space around it if the shape is different."}
            </p>
          </div>

          <div>
            <Label htmlFor="banner-link">Opens when tapped</Label>
            <Select
              value={link ?? NO_LINK}
              onValueChange={(v) => setLink(v === NO_LINK ? null : v)}
            >
              <SelectTrigger id="banner-link" className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_LINK}>Nothing</SelectItem>
                {linkOptions.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="banner-alt">Description</Label>
            <Input
              id="banner-alt"
              className="mt-1"
              value={alt}
              maxLength={160}
              onChange={(e) => setAlt(e.target.value)}
              placeholder="Year End Sale: 25% off pickles"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Read aloud to customers who can't see the picture, and used by Google.
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button
            disabled={busy}
            onClick={() => void onSave({ alt: alt.trim(), link, fit, position })}
          >
            {busy ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
