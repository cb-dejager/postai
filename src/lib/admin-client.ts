import { adminToken, api, ApiError } from "@/lib/api-client";
import type { AdminOrderDto, OrderDto } from "@/lib/types";

/** Never put credentials in a URL. Preview gateways can filter nonstandard headers. */
async function fetchQueue(token: string | null, signal?: AbortSignal) {
  const result = await api<{ items: AdminOrderDto[]; cookieActive: boolean }>("/api/admin/orders", {
    signal,
    ...(token ? { method: "POST", json: { sessionToken: token } } : {}),
  });
  if (!Array.isArray(result.items)) throw new ApiError("generic", 502);
  return result;
}

export async function listPrintOrders(signal?: AbortSignal) {
  return (await fetchQueue(adminToken.get(), signal)).items;
}

export async function unlockPrintQueue(password: string) {
  const { token } = await api<{ token: string }>("/api/admin/login", { method: "POST", json: { password } });
  if (!token) throw new ApiError("generic", 502);
  // The first request validates the token and probes the HttpOnly cookie in one trip.
  // Only a verified login without a working cookie needs an in-tab credential.
  const { items, cookieActive } = await fetchQueue(token);
  if (cookieActive) adminToken.clear();
  else adminToken.set(token);
  return items;
}

export async function lockPrintQueue() {
  await api("/api/admin/logout", { method: "POST", json: { sessionToken: adminToken.get() } });
  adminToken.clear();
}

export function shipOrder(id: string, trackingCode: string) {
  return api<OrderDto>(`/api/admin/orders/${id}`, {
    method: "PATCH", json: { sessionToken: adminToken.get(), action: "mark_sent", trackingCode },
  });
}
