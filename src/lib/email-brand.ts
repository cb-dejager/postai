/**
 * Shared PostAI mail layout — every outbound mail (documents, test mails,
 * notifications) wraps its content in this one brand style: accent bar,
 * wordmark, readable type, service note. Inline styles only, so it renders in
 * Gmail, Outlook and Apple Mail without external CSS.
 */

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function paragraphsHtml(paragraphs: string[]): string {
  return paragraphs
    .map((paragraph) =>
      `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;">${escapeHtml(paragraph)
        .replace(/\n/g, "<br>")}</p>`,
    )
    .join("");
}

export function brandEmailHtml(input: {
  title: string;
  paragraphs: string[];
  note?: string;
}): string {
  const note = input.note ?? "PostAI";
  return `<!doctype html>
<html lang="nl">
<body style="margin:0;padding:0;background:#f4f5fb;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(input.title)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5fb;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:600px;background:#ffffff;border-radius:16px;border:1px solid #e6e8f2;overflow:hidden;">
        <tr><td style="background:#6f42ec;padding:16px 26px;">
          <span style="font:800 17px/1 Arial,Helvetica,sans-serif;color:#ffffff;letter-spacing:-0.02em;">CollaBrains&nbsp;PostAI</span>
        </td></tr>
        <tr><td style="padding:26px 26px 8px;">
          <h1 style="margin:0 0 16px;font-size:21px;line-height:1.3;color:#151f3d;">${escapeHtml(input.title)}</h1>
          ${paragraphsHtml(input.paragraphs)}
        </td></tr>
        <tr><td style="padding:14px 26px 26px;">
          <p style="margin:14px 0 0;padding-top:14px;border-top:1px solid #eef0f8;font-size:12.5px;line-height:1.5;color:#8a90a6;">${escapeHtml(note)}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
