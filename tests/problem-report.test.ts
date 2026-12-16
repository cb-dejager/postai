import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_REPORT_ATTACHMENT_BYTES,
  sanitizeAttachmentName,
  sanitizeReportRoute,
  sanitizeViewport,
} from "../src/lib/reports";
import {
  problemReportCreateSchema,
  reportContextSchema,
} from "../src/lib/validation";

test("report routes reduce to a same-origin pathname", () => {
  assert.equal(sanitizeReportRoute("/agenda?x=1#y"), "/agenda");
  assert.equal(sanitizeReportRoute("/generator?mode=letter"), "/generator");
  assert.equal(sanitizeReportRoute("/probleem-melden"), "/probleem-melden");
  assert.equal(sanitizeReportRoute("  /dashboard  "), "/dashboard");
});

test("report routes reject anything that is not a plain path", () => {
  assert.equal(sanitizeReportRoute("javascript:alert(1)"), null);
  assert.equal(sanitizeReportRoute("//evil.example/x"), null);
  assert.equal(sanitizeReportRoute("https://evil.example/x"), null);
  assert.equal(sanitizeReportRoute("/a/../../etc/passwd"), null);
  assert.equal(sanitizeReportRoute(null), null);
  assert.equal(sanitizeReportRoute(`/${"a".repeat(300)}`), null);
  assert.equal(sanitizeReportRoute("/pa th"), null);
});

test("viewport context is clamped to sane integers", () => {
  assert.deepEqual(sanitizeViewport({ w: 375, h: 812 }), { w: 375, h: 812 });
  assert.equal(sanitizeViewport({ w: -5, h: 812 }), null);
  assert.equal(sanitizeViewport({ w: 99999, h: 812 }), null);
  assert.equal(sanitizeViewport({ w: 375.5, h: 812 }), null);
  assert.equal(sanitizeViewport("375x812"), null);
});

test("attachment names are basename-only and header-safe", () => {
  assert.equal(sanitizeAttachmentName("../../etc/passwd"), "passwd");
  assert.equal(sanitizeAttachmentName("C:\\Users\\x\\shot.png"), "shot.png");
  assert.equal(sanitizeAttachmentName('evil"; filename="x.pdf'), 'evil; filename=x.pdf');
  assert.equal(sanitizeAttachmentName("a\nb\tc.png"), "a b c.png");
  assert.equal(sanitizeAttachmentName(""), "bijlage");
  assert.equal(sanitizeAttachmentName(undefined), "bijlage");
  assert.ok(sanitizeAttachmentName("x".repeat(500)).length <= 255);
});

test("report creation input is bounded and defaults priority to normal", () => {
  const ok = problemReportCreateSchema.safeParse({
    subject: "  Knop reageert niet  ",
    category: "bug",
    description: "Op mobiel gebeurt er niets na het tikken op de knop.",
    route: "/agenda?x=1",
    context: { viewport: { w: 375, h: 812 }, locale: "nl" },
  });
  assert.ok(ok.success);
  if (ok.success) {
    assert.equal(ok.data.subject, "Knop reageert niet");
    assert.equal(ok.data.priority, "normal");
    assert.equal(ok.data.route, "/agenda?x=1");
  }

  assert.ok(
    !problemReportCreateSchema.safeParse({
      subject: "x",
      category: "bug",
      description: "te kort",
    }).success,
  );
  assert.ok(
    !problemReportCreateSchema.safeParse({
      subject: "Geldig onderwerp hier",
      category: "malware",
      description: "Deze categorie bestaat niet in de lijst met opties.",
    }).success,
  );
  assert.ok(
    !problemReportCreateSchema.safeParse({
      subject: "Geldig onderwerp hier",
      category: "bug",
      description: "x".repeat(4001),
    }).success,
  );
});

test("report context is a whitelist: unknown keys never survive", () => {
  const parsed = reportContextSchema.safeParse({
    viewport: { w: 768, h: 1024 },
    locale: "de",
    userAgent: "Mozilla/5.0",
    sessionToken: "super-secret",
    cookies: "postai_session=abc",
    headers: { authorization: "Bearer x" },
    description: "not technical context",
  });
  assert.ok(parsed.success);
  if (parsed.success) {
    assert.deepEqual(Object.keys(parsed.data).sort(), ["locale", "userAgent", "viewport"]);
    assert.equal("sessionToken" in parsed.data, false);
    assert.equal("cookies" in parsed.data, false);
  }

  assert.ok(
    !reportContextSchema.safeParse({
      userAgent: "bad\u0007agent",
    }).success,
  );
});

test("attachment limits are the documented ones", () => {
  assert.equal(MAX_REPORT_ATTACHMENT_BYTES, 1_000_000);
});
