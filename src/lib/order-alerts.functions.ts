import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { requireAdmin } from "./admin.server";
import { getAlertConfig, sendStatusAlerts, sendTestAlerts } from "./order-alerts.server";

const StatusInput = z.object({
  order_ids: z.array(z.string().uuid()).min(1).max(25),
  status: z.enum(["confirmed", "out_for_delivery", "delivered", "cancelled"]),
});

export const notifyOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => StatusInput.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);

    // Matching on the saved status means an order that was moved again in the
    // meantime isn't announced with an outdated one.
    const { data: orders, error } = await supabaseAdmin
      .from("orders")
      .select("id, customer_name, phone, user_id")
      .in("id", data.order_ids)
      .eq("status", data.status);
    if (error) {
      console.error("[notifyOrderStatus] orders fetch:", error);
      throw new Error("Could not load the orders.");
    }

    const recipients = await Promise.all(
      (orders ?? []).map(async ({ user_id, ...order }) => ({
        ...order,
        email: user_id
          ? ((await supabaseAdmin.auth.admin.getUserById(user_id)).data.user?.email ?? null)
          : null,
      })),
    );
    const results = await sendStatusAlerts(recipients, data.status);
    return {
      sent: results.filter((r) => r.ok).length,
      failed: results.filter((r) => !r.ok).length,
    };
  });

export const getOrderAlertSetup = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const { email, whatsapp } = getAlertConfig();
    // Only where alerts go. Passwords and tokens never leave the server.
    return {
      email: email && { kitchen: email.kitchen },
      whatsapp: whatsapp && { kitchen: whatsapp.kitchen },
    };
  });

export const sendTestOrderAlert = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    return sendTestAlerts();
  });
