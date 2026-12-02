import "server-only";

// ClicknPay (PayMe) integration.
// Flow: create order -> redirect customer to paymeURL -> customer returns to returnUrl
//       -> check order status by clientReference -> fulfil on SUCCESS.
const BASE = process.env.CLICKNPAY_BASE || "https://backendservices.clicknpay.africa:2081";
const PUBLIC_ID = process.env.CLICKNPAY_PUBLIC_ID || "PKPvockPykIPZKhJK";
// Status endpoint path; {ref} is replaced by the clientReference. Overridable if the
// gateway uses a different path than the default.
const STATUS_PATH = process.env.CLICKNPAY_STATUS_PATH || "/payme/orders/{ref}";

export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://papraz.vercel.app").replace(/\/$/, "");

export type CreateOrderInput = {
  clientReference: string;
  amount: number;
  description: string;
  email?: string | null;
  phone?: string | null;
  returnUrl: string;
};

export async function createOrder(input: CreateOrderInput): Promise<{ paymeUrl: string | null; clientReference: string; raw: any }> {
  const body = {
    channel: "AUTOMATED",
    clientReference: input.clientReference,
    currency: "USD",
    customerCharged: true,
    customerPhoneNumber: input.phone || "",
    customerEmail: input.email || "",
    description: input.description,
    multiplePayments: false,
    orderYpe: "DYNAMIC",
    productsList: [
      { description: input.description, id: 0, price: input.amount, productName: "Papraz subscription", quantity: 1 },
    ],
    publicUniqueId: PUBLIC_ID,
    returnUrl: input.returnUrl,
  };
  const res = await fetch(`${BASE}/payme/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const text = await res.text();
  let raw: any = null;
  try { raw = JSON.parse(text); } catch { raw = { text }; }
  if (!res.ok) throw new Error(`Payment gateway error (${res.status})`);
  const paymeUrl = raw?.paymeURL || raw?.paymeUrl || raw?.redirectUrl || null;
  return { paymeUrl, clientReference: raw?.clientReference || input.clientReference, raw };
}

export type OrderStatus = "SUCCESS" | "PENDING" | "FAILED" | "UNKNOWN";

export async function checkStatus(clientReference: string): Promise<{ status: OrderStatus; raw: any }> {
  const path = STATUS_PATH.replace("{ref}", encodeURIComponent(clientReference));
  try {
    const res = await fetch(`${BASE}${path}`, { headers: { "Content-Type": "application/json" }, cache: "no-store" });
    const text = await res.text();
    let raw: any = null;
    try { raw = JSON.parse(text); } catch { raw = { text }; }
    const s = String(raw?.status || raw?.orderStatus || raw?.paymentStatus || "").toUpperCase();
    const status: OrderStatus = s.includes("SUCCESS") || s.includes("PAID") || s.includes("COMPLETE")
      ? "SUCCESS"
      : s.includes("FAIL") || s.includes("CANCEL") || s.includes("DECLIN")
      ? "FAILED"
      : s.includes("PEND")
      ? "PENDING"
      : "UNKNOWN";
    return { status, raw };
  } catch (e: any) {
    return { status: "UNKNOWN", raw: { error: e?.message } };
  }
}
