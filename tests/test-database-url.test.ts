import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateLocalTestDatabaseUrl } from "./global-setup";

describe("test database URL isolation", () => {
  it("accepts a local PostgreSQL URL ending in _test", () => {
    const url = "postgresql://test:test@127.0.0.1:5432/postai_test";
    assert.equal(validateLocalTestDatabaseUrl(url), url);
  });

  it("rejects remote hosts, non-test databases, and non-PostgreSQL schemes", () => {
    assert.throws(() => validateLocalTestDatabaseUrl("postgresql://test:test@db.example/postai_test"), /Refusing test DB/);
    assert.throws(() => validateLocalTestDatabaseUrl("postgresql://test:test@localhost/postai"), /Refusing test DB/);
    assert.throws(() => validateLocalTestDatabaseUrl("mysql://test:test@localhost/postai_test"), /Refusing test DB/);
  });

  it("rejects URI query parameters that can override the local connection route", () => {
    for (const option of ["host=remote.example", "hostaddr=192.0.2.1", "service=production", "servicefile=/tmp/pg_service.conf"]) {
      assert.throws(
        () => validateLocalTestDatabaseUrl(`postgresql://test:test@127.0.0.1/postai_test?${option}`),
        /Refusing test DB/,
        option,
      );
    }
  });
});
