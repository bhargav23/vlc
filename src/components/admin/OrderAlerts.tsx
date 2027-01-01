import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Bell, BellOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { orderRef } from "@/lib/order-ref";

const POLL_MS = 15_000;
const RING_AGAIN_MS = 10_000;
const TOAST_ID = "new-orders";

type PendingOrder = {
  id: string;
  customer_name: string;
  total: number;
  created_at: string;
};

// Under ["admin", "orders"], so changing an order's status refreshes this too.
const PENDING_KEY = ["admin", "orders", "pending-alert"];

export function usePendingOrders() {
  return useQuery({
    queryKey: PENDING_KEY,
    queryFn: async () => {
      const { data, count, error } = await supabase
        .from("orders")
        .select("id, customer_name, total, created_at", { count: "exact" })
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return { orders: (data ?? []) as PendingOrder[], count: count ?? 0 };
    },
    refetchInterval: POLL_MS,
    // The Admin page usually sits behind other windows in the kitchen.
    refetchIntervalInBackground: true,
  });
}

/** Browsers block sound until the page has been clicked or a key pressed. */
function useBell() {
  const audio = useRef<AudioContext | null>(null);
  const [ready, setReady] = useState(false);

  const unlock = useCallback(async () => {
    try {
      audio.current ??= new AudioContext();
      await audio.current.resume();
      setReady(audio.current.state === "running");
    } catch {
      setReady(false);
    }
  }, []);

  useEffect(() => {
    const events = ["pointerdown", "keydown"] as const;
    const onFirstUse = () => void unlock();
    events.forEach((e) => window.addEventListener(e, onFirstUse, { once: true }));
    return () => {
      events.forEach((e) => window.removeEventListener(e, onFirstUse));
      void audio.current?.close();
      audio.current = null;
    };
  }, [unlock]);

  const ring = useCallback(() => {
    const ctx = audio.current;
    if (!ctx || ctx.state !== "running") return;
    [880, 660, 880, 660].forEach((frequency, i) => {
      const start = ctx.currentTime + i * 0.28;
      const tone = ctx.createOscillator();
      const volume = ctx.createGain();
      tone.frequency.value = frequency;
      volume.gain.setValueAtTime(0.0001, start);
      volume.gain.exponentialRampToValueAtTime(0.6, start + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.26);
      tone.connect(volume).connect(ctx.destination);
      tone.start(start);
      tone.stop(start + 0.27);
    });
  }, []);

  return { ready, unlock, ring };
}

function showBrowserNotification(title: string, body: string) {
  try {
    if (Notification.permission === "granted") new Notification(title, { body, tag: TOAST_ID });
  } catch {
    // Not available in this browser (Android Chrome, for one). The pop-up and sound still work.
  }
}

/** Rings and shows a pop-up on every admin page until a new order is opened or dismissed. */
export function OrderAlerts() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data } = usePendingOrders();
  const { ready, unlock, ring } = useBell();
  const [muted, setMuted] = useState(false);
  const [waiting, setWaiting] = useState<PendingOrder[]>([]);
  // Orders already there when the page opened are counted in the menu, not rung for.
  const seen = useRef<{ ids: Set<string>; since: number } | null>(null);

  useEffect(() => {
    if (!data) return;
    if (!seen.current) {
      seen.current = {
        ids: new Set(data.orders.map((o) => o.id)),
        since: data.orders.length > 0 ? Date.parse(data.orders[0].created_at) : 0,
      };
      return;
    }
    const { ids, since } = seen.current;
    const fresh = data.orders.filter((o) => !ids.has(o.id) && Date.parse(o.created_at) >= since);
    data.orders.forEach((o) => ids.add(o.id));
    // An order handled elsewhere (another phone, say) stops ringing here as well.
    const stillPending = new Set(data.orders.map((o) => o.id));
    setWaiting((current) => {
      const kept = current.filter((o) => stillPending.has(o.id));
      return fresh.length === 0 && kept.length === current.length ? current : [...fresh, ...kept];
    });
    if (fresh.length === 0) return;
    void qc.invalidateQueries({ queryKey: ["admin", "orders"] });
    showBrowserNotification(
      fresh.length === 1 ? "New order" : `${fresh.length} new orders`,
      fresh.map((o) => `${o.customer_name}, Rs ${Number(o.total)}`).join("\n"),
    );
  }, [data, qc]);

  useEffect(() => {
    if (waiting.length === 0) {
      toast.dismiss(TOAST_ID);
      return;
    }
    const [first] = waiting;
    toast(waiting.length === 1 ? "New order" : `${waiting.length} new orders`, {
      id: TOAST_ID,
      duration: Infinity,
      closeButton: true,
      description:
        waiting.length === 1
          ? `${orderRef(first.id)}: ${first.customer_name}, Rs ${Number(first.total)}`
          : waiting.map((o) => o.customer_name).join(", "),
      action: {
        label: "View orders",
        onClick: () => {
          setWaiting([]);
          void navigate({ to: "/admin/orders" });
        },
      },
      onDismiss: () => setWaiting([]),
    });
  }, [waiting, navigate]);

  useEffect(() => {
    if (waiting.length === 0 || muted) return;
    ring();
    const timer = window.setInterval(ring, RING_AGAIN_MS);
    return () => window.clearInterval(timer);
  }, [waiting, muted, ring]);

  // The pop-up never times out, so it has to go when the admin area is left.
  useEffect(() => () => void toast.dismiss(TOAST_ID), []);

  const on = ready && !muted;
  return (
    <Button
      variant="outline"
      size="sm"
      aria-pressed={on}
      className="mb-3 w-full justify-start gap-2 rounded-lg lg:mb-4"
      // Keeps this press from also counting as the page's "first use", which would
      // turn the sound on just before the click handler toggles it off again.
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onClick={async () => {
        if (on) return setMuted(true);
        setMuted(false);
        await unlock();
        ring();
        if ("Notification" in window && Notification.permission === "default")
          void Notification.requestPermission();
      }}
    >
      {on ? <Bell className="h-4 w-4 text-primary" /> : <BellOff className="h-4 w-4" />}
      {on ? "Order sound is on" : "Turn on order sound"}
    </Button>
  );
}
