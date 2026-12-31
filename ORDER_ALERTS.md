# Order alerts

| Alert | Kitchen | Customer |
| --- | --- | --- |
| Sound and pop-up on the Admin page | New order | – |
| Email | New order | Order received, status changes (signed-in customers only) |
| WhatsApp | New order | Order received, status changes |

Status changes are Confirmed, Out for delivery, Delivered and Cancelled.

The Admin sound works without any setup. Email and WhatsApp stay off until their
values are added in Netlify under **Project configuration > Environment variables**.
Redeploy after adding them, then use **Admin > Site > Order alerts > Send a test**.

Never commit these values: this file and `.env.example` hold names only.

## Email (Gmail)

1. In the Gmail account that will send the alerts, turn on 2-Step Verification.
2. Create an app password at <https://myaccount.google.com/apppasswords>.
3. Add in Netlify:
   - `GMAIL_USER`: the full Gmail address
   - `GMAIL_APP_PASSWORD`: the 16-character app password (mark it as secret)
   - `ORDER_ALERT_EMAILS`: optional, where kitchen alerts go, separated by commas.
     Without it they go to `GMAIL_USER`.

Changing the Gmail password cancels the app password, so create a new one afterwards.

## WhatsApp (Meta Cloud API)

1. In Meta Business Suite, create a business account, and in Meta for Developers an app
   with WhatsApp added.
2. Add a phone number. Use one that is **not** active in a WhatsApp app. Moving the
   number customers already chat with can disconnect it from the phone.
3. Add a payment method. Meta charges per delivered message.
4. Create a system user with access to the app and the WhatsApp account, and generate a
   permanent token with the `whatsapp_business_messaging` permission.
5. In WhatsApp Manager, create the three templates below: category **Utility**, language
   **English** (`en`), variable type **Number**. Wait until each one is approved.
6. Add in Netlify:
   - `WHATSAPP_TOKEN`: the permanent token (mark it as secret)
   - `WHATSAPP_PHONE_NUMBER_ID`: the ID of the number, not the number itself
   - `ORDER_ALERT_WHATSAPP`: the kitchen's numbers, separated by commas
   - `WHATSAPP_TEMPLATE_LANGUAGE`: only if the templates are not in `en`

### `vk_new_order` (to the kitchen)

```
New order {{1}}

Customer: {{2}}
Phone: {{3}}
Items: {{4}}
Total: Rs {{5}}
Delivery: {{6}}
Address: {{7}}

Open the Admin page to confirm it.
```

Samples: `VK-1A2B3C4D`, `Sita Rao`, `+91 9876543210`, `2 x Beans, 1 x Lemon Pickle`,
`176`, `Sat, 2 Jan, morning (6–8 AM)`, `12-3 Main Road, Bhimavaram - 534201`

### `vk_order_received` (to the customer)

```
Hello {{1}}, we have received your Velocity Kitchen order {{2}}.

Items: {{3}}
Total to pay on delivery: Rs {{4}}
Delivery: {{5}}

To change anything, call +91 94932 23259.
```

Samples: `Sita Rao`, `VK-1A2B3C4D`, `2 x Beans, 1 x Lemon Pickle`, `176`,
`Sat, 2 Jan, morning (6–8 AM)`

### `vk_order_update` (to the customer)

```
Hello {{1}}, your Velocity Kitchen order {{2}} is now {{3}}.

For any question, call +91 94932 23259.
```

Samples: `Sita Rao`, `VK-1A2B3C4D`, `out for delivery`

The names and the order of the variables must match `src/lib/order-alerts.server.ts`.
