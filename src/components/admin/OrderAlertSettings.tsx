import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, CircleDashed, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { logger } from "@/lib/logger";
import { getOrderAlertSetup, sendTestOrderAlert } from "@/lib/order-alerts.functions";

const CHANNELS = [
  { id: "email", label: "Email" },
  { id: "whatsapp", label: "WhatsApp" },
] as const;

export function OrderAlertSettings() {
  const loadSetup = useServerFn(getOrderAlertSetup);
  const sendTest = useServerFn(sendTestOrderAlert);
  const { data: setup, isError } = useQuery({
    queryKey: ["admin", "order-alert-setup"],
    queryFn: () => loadSetup(),
  });
  const test = useMutation({
    mutationFn: () => sendTest(),
    onError: (error) => {
      logger.error("[admin.alerts] test:", error);
      toast.error("Could not send the test. Please try again.");
    },
  });
  const canTest = CHANNELS.some(({ id }) => (setup?.[id]?.kitchen.length ?? 0) > 0);

  return (
    <section className="mt-6 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Order alerts</h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Sent to the kitchen for every new order, and to the customer when the order is received
            or its status changes.
          </p>
        </div>
        <Button
          className="rounded-full"
          disabled={!canTest || test.isPending}
          onClick={() => test.mutate()}
        >
          {test.isPending ? "Sending…" : "Send a test"}
        </Button>
      </div>

      {isError && <p className="mt-4 text-sm">Could not load the alert settings.</p>}

      {setup && (
        <ul className="mt-5 divide-y divide-border rounded-xl border border-border">
          {CHANNELS.map(({ id, label }) => {
            const channel = setup[id];
            const results = test.data?.filter((r) => r.channel === id) ?? [];
            return (
              <li key={id} className="flex gap-3 p-3 text-sm">
                {channel ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                ) : (
                  <CircleDashed className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                )}
                <div className="min-w-0">
                  <p className="font-semibold">{label}</p>
                  <p className="break-words text-muted-foreground">
                    {!channel
                      ? "Not set up yet. The steps are in ORDER_ALERTS.md in the project."
                      : channel.kitchen.length > 0
                        ? `Kitchen alerts go to ${channel.kitchen.join(", ")}`
                        : "Customers get messages. No kitchen number is set."}
                  </p>
                  {results.map((r) => (
                    <p key={r.to} className="mt-1 flex items-start gap-1.5 break-words">
                      {r.ok ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                      ) : (
                        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" />
                      )}
                      <span className="min-w-0">
                        {r.ok ? `Test sent to ${r.to}` : `Failed for ${r.to}: ${r.error}`}
                      </span>
                    </p>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
