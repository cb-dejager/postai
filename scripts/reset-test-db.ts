import { Pool } from "pg";
import { testDatabaseUrl } from "../tests/global-setup";

async function main() {
  const connectionString = testDatabaseUrl();
  const url = new URL(connectionString);
  const dbName = decodeURIComponent(url.pathname.replace(/^\//, ""));
  const adminUrl = new URL(connectionString);
  adminUrl.pathname = "/postgres";
  adminUrl.searchParams.delete("host");
  const pool = new Pool({ connectionString: adminUrl.toString() });
  const quotedDbName = `"${dbName.replaceAll('"', '""')}"`;
  try {
    const active = await pool.query("SELECT pid FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()", [dbName]);
    if (active.rowCount) throw new Error(`Refusing to reset ${dbName}: it has active database connections.`);
    await pool.query(`DROP DATABASE ${quotedDbName}`);
    await pool.query(`CREATE DATABASE ${quotedDbName}`);
    console.log(`Reset the isolated local test database ${dbName}.`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
