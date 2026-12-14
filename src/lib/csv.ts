import type { AdminOrderDto } from "@/lib/types";

/** Escapes a single CSV field according to RFC 4180 and mitigates spreadsheet formula injection. */
function escapeCsv(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Downloads filtered admin orders as a UTF-8 CSV (with BOM for Excel umlaut compatibility). */
export function downloadOrdersCsv(orders: AdminOrderDto[], fileName: string): void {
  const headers = [
    "Order ID",
    "Status",
    "Paid At",
    "Sent At",
    "Carrier",
    "Method",
    "Amount (EUR)",
    "Tracking Code",
    "Customer Name",
    "Customer Email",
    "Sender Country",
    "Recipient Name",
    "Recipient Line 1",
    "Recipient Line 2",
    "Reference",
    "Subject",
  ];

  const rows = orders.map((order) => [
    order.id.slice(0, 8).toUpperCase(),
    order.status,
    order.paidAt ?? order.createdAt,
    order.sentAt ?? "",
    order.carrier,
    order.shippingMethod,
    (order.amountCents / 100).toFixed(2),
    order.trackingCode ?? "",
    order.customerName,
    order.customerEmail,
    order.snapshot.sender.country,
    order.snapshot.recipient.name,
    order.snapshot.recipient.line1,
    order.snapshot.recipient.line2,
    order.snapshot.reference,
    order.snapshot.subject,
  ]);

  const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(";")).join("\r\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName.endsWith(".csv") ? fileName : `${fileName}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}
