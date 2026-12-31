import nodemailer from "nodemailer";
import { orderRef } from "./order-ref";
import { BRAND_PHONE_DISPLAY } from "./whatsapp";

// Order alerts by email (Gmail) and WhatsApp (Meta Cloud API).
// Setup steps and the WhatsApp template texts are in ORDER_ALERTS.md.
//
// Nothing here throws: an order is already saved when its alerts go out, so a
// failed alert is logged and must never look like a failed order.

const GRAPH_URL = "https://graph.facebook.com/v26.0";
const REQUEST_TIMEOUT_MS = 6_000;
const ADMIN_ORDERS_URL = "https://velocitykitchen.in/admin/orders";

const TEMPLATES = {
  kitchenNewOrder: "vk_new_order",
  customerReceived: "vk_order_received",
  customerUpdate: "vk_order_update",
} as const;

export type AlertOrder = {
  id: string;
  customer_name: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
  landmark: string | null;
  slot: "morning" | "evening";
  delivery_date: string | null;
  delivery_fee: number;
  total: number;
  items: { name: string; qty: number; price: number }[];
};

export type NotifiableStatus = "confirmed" | "out_for_delivery" | "delivered" | "cancelled";

export type AlertResult = {
  channel: "email" | "whatsapp";
  audience: "kitchen" | "customer";
  to: string;
  ok: boolean;
  error?: string;
};

type Alert = Pick<AlertResult, "channel" | "audience" | "to"> & {
  send: (mailer: Mailer | null) => Promise<void>;
};

// ---------- Configuration (Netlify environment variables) ----------

const list = (value: string | undefined) =>
  (value ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

/** WhatsApp wants the country code and digits only: 9876543210 -> 919876543210. */
export function toWhatsAppNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "").replace(/^0+/, "");
  return digits.length === 10 ? `91${digits}` : digits;
}

export function getAlertConfig() {
  const user = process.env.GMAIL_USER?.trim();
  // Google shows the app password in groups of four; the spaces aren't part of it.
  const password = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  const token = process.env.WHATSAPP_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const kitchenEmails = list(process.env.ORDER_ALERT_EMAILS);
  return {
    email:
      user && password
        ? { user, password, kitchen: kitchenEmails.length > 0 ? kitchenEmails : [user] }
        : null,
    whatsapp:
      token && phoneNumberId
        ? {
            token,
            phoneNumberId,
            language: process.env.WHATSAPP_TEMPLATE_LANGUAGE?.trim() || "en",
            kitchen: list(process.env.ORDER_ALERT_WHATSAPP).map(toWhatsAppNumber),
          }
        : null,
  };
}

type EmailConfig = NonNullable<ReturnType<typeof getAlertConfig>["email"]>;
type WhatsAppConfig = NonNullable<ReturnType<typeof getAlertConfig>["whatsapp"]>;

// ---------- Senders ----------

type Mailer = ReturnType<typeof createMailer>;

function createMailer({ user, password }: EmailConfig) {
  return nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass: password },
    pool: true,
    maxConnections: 3,
    connectionTimeout: REQUEST_TIMEOUT_MS,
    greetingTimeout: REQUEST_TIMEOUT_MS,
    socketTimeout: REQUEST_TIMEOUT_MS,
  });
}

function emailAlert(
  config: EmailConfig,
  audience: Alert["audience"],
  to: string,
  subject: string,
  text: string,
): Alert {
  return {
    channel: "email",
    audience,
    to,
    send: async (mailer) => {
      await mailer!.sendMail({
        from: { name: "Velocity Kitchen", address: config.user },
        to,
        subject,
        text,
      });
    },
  };
}

/** Template values can't be empty or hold line breaks, tabs or runs of spaces. */
function templateValue(value: string, maxLength: number): string {
  const clean = value.replace(/\s+/g, " ").trim() || "-";
  const chars = Array.from(clean);
  return chars.length > maxLength ? `${chars.slice(0, maxLength - 1).join("")}…` : clean;
}

function whatsAppAlert(
  config: WhatsAppConfig,
  audience: Alert["audience"],
  to: string,
  template: string,
  values: string[],
): Alert {
  return {
    channel: "whatsapp",
    audience,
    to,
    send: async () => {
      const response = await fetch(`${GRAPH_URL}/${config.phoneNumberId}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to,
          type: "template",
          template: {
            name: template,
            language: { code: config.language },
            components: [
              { type: "body", parameters: values.map((text) => ({ type: "text", text })) },
            ],
          },
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (response.ok) return;
      const body = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      throw new Error(body?.error?.message ?? `WhatsApp answered ${response.status}`);
    },
  };
}

async function deliver(alerts: Alert[], context: string): Promise<AlertResult[]> {
  if (alerts.length === 0) return [];
  const { email } = getAlertConfig();
  const mailer = email && alerts.some((a) => a.channel === "email") ? createMailer(email) : null;
  try {
    return await Promise.all(
      alerts.map(async ({ send, ...alert }): Promise<AlertResult> => {
        try {
          await send(mailer);
          return { ...alert, ok: true };
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          // No phone number or address in the log, only which alert failed.
          console.error(`[alerts] ${context}: ${alert.audience} ${alert.channel} failed:`, message);
          return { ...alert, ok: false, error: message };
        }
      }),
    );
  } finally {
    mailer?.close();
  }
}

// ---------- Messages ----------

const SLOT_LABELS = { morning: "morning (6–8 AM)", evening: "evening (5–8 PM)" };

function deliveryLabel(order: Pick<AlertOrder, "delivery_date" | "slot">): string {
  const slot = SLOT_LABELS[order.slot];
  if (!order.delivery_date) return slot;
  const day = new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${order.delivery_date}T00:00:00Z`));
  return `${day}, ${slot}`;
}

const addressLabel = (o: AlertOrder) =>
  [o.address, o.landmark && `near ${o.landmark}`, `${o.city} - ${o.pincode}`]
    .filter(Boolean)
    .join(", ");

const itemLines = (o: AlertOrder) =>
  [
    ...o.items.map((i) => `${i.qty} x ${i.name.trim()}: Rs ${i.price * i.qty}`),
    o.delivery_fee > 0 ? `Delivery charge: Rs ${o.delivery_fee}` : "Delivery charge: free",
  ].join("\n");

const itemSummary = (o: AlertOrder) => o.items.map((i) => `${i.qty} x ${i.name.trim()}`).join(", ");

function kitchenAlerts(order: AlertOrder): Alert[] {
  const { email, whatsapp } = getAlertConfig();
  const ref = orderRef(order.id);
  const delivery = deliveryLabel(order);
  const alerts: Alert[] = [];

  if (email) {
    const text = [
      `New order ${ref}`,
      `Delivery: ${delivery}`,
      `${itemLines(order)}\nTotal: Rs ${order.total} (cash or UPI on delivery)`,
      `${order.customer_name}\n+91 ${order.phone}\n${addressLabel(order)}`,
      `See all orders: ${ADMIN_ORDERS_URL}`,
    ].join("\n\n");
    for (const to of email.kitchen)
      alerts.push(
        emailAlert(email, "kitchen", to, `New order ${ref}: Rs ${order.total}, ${delivery}`, text),
      );
  }
  if (whatsapp) {
    const values = [
      ref,
      templateValue(order.customer_name, 80),
      `+91 ${order.phone}`,
      templateValue(itemSummary(order), 400),
      String(order.total),
      delivery,
      templateValue(addressLabel(order), 250),
    ];
    for (const to of whatsapp.kitchen)
      alerts.push(whatsAppAlert(whatsapp, "kitchen", to, TEMPLATES.kitchenNewOrder, values));
  }
  return alerts;
}

function customerReceivedAlerts(order: AlertOrder, customerEmail: string | null): Alert[] {
  const { email, whatsapp } = getAlertConfig();
  const ref = orderRef(order.id);
  const delivery = deliveryLabel(order);
  const alerts: Alert[] = [];

  if (email && customerEmail) {
    const text = [
      `Hello ${order.customer_name},`,
      `We have received your order ${ref}.`,
      `${itemLines(order)}\nTotal to pay on delivery: Rs ${order.total} (cash or UPI)`,
      `Delivery: ${delivery}\n${addressLabel(order)}`,
      `To change anything, call us on ${BRAND_PHONE_DISPLAY}.`,
      "Velocity Kitchen",
    ].join("\n\n");
    alerts.push(
      emailAlert(email, "customer", customerEmail, `We received your order ${ref}`, text),
    );
  }
  if (whatsapp)
    alerts.push(
      whatsAppAlert(
        whatsapp,
        "customer",
        toWhatsAppNumber(order.phone),
        TEMPLATES.customerReceived,
        [
          templateValue(order.customer_name, 80),
          ref,
          templateValue(itemSummary(order), 400),
          String(order.total),
          delivery,
        ],
      ),
    );
  return alerts;
}

/** Tells the kitchen and the customer about an order that was just saved. */
export function sendNewOrderAlerts(order: AlertOrder, customerEmail: string | null) {
  return deliver(
    [...kitchenAlerts(order), ...customerReceivedAlerts(order, customerEmail)],
    `order ${orderRef(order.id)}`,
  );
}

const STATUS_TEXT: Record<NotifiableStatus, string> = {
  confirmed: "confirmed",
  out_for_delivery: "out for delivery",
  delivered: "delivered",
  cancelled: "cancelled",
};

export type StatusRecipient = {
  id: string;
  customer_name: string;
  phone: string;
  email: string | null;
};

/** Tells customers that their order moved to `status`. */
export function sendStatusAlerts(orders: StatusRecipient[], status: NotifiableStatus) {
  const { email, whatsapp } = getAlertConfig();
  const statusText = STATUS_TEXT[status];
  const alerts = orders.flatMap((order) => {
    const ref = orderRef(order.id);
    const forOrder: Alert[] = [];
    if (email && order.email)
      forOrder.push(
        emailAlert(
          email,
          "customer",
          order.email,
          `Your order ${ref} is ${statusText}`,
          [
            `Hello ${order.customer_name},`,
            `Your Velocity Kitchen order ${ref} is now ${statusText}.`,
            `For any question, call us on ${BRAND_PHONE_DISPLAY}.`,
            "Velocity Kitchen",
          ].join("\n\n"),
        ),
      );
    if (whatsapp)
      forOrder.push(
        whatsAppAlert(
          whatsapp,
          "customer",
          toWhatsAppNumber(order.phone),
          TEMPLATES.customerUpdate,
          [templateValue(order.customer_name, 80), ref, statusText],
        ),
      );
    return forOrder;
  });
  return deliver(alerts, `status ${status}`);
}

/** Sends a clearly marked sample order to the kitchen's own email and WhatsApp. */
export function sendTestAlerts() {
  const sample: AlertOrder = {
    id: "00000000-0000-0000-0000-000000000000",
    customer_name: "TEST, not a real order",
    phone: "9000000000",
    address: "Test address",
    city: "Bhimavaram",
    pincode: "534201",
    landmark: null,
    slot: "morning",
    delivery_date: null,
    delivery_fee: 0,
    total: 100,
    items: [{ name: "Test item", qty: 1, price: 100 }],
  };
  return deliver(kitchenAlerts(sample), "test");
}
