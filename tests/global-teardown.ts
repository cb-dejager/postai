import { Pool } from "pg";
import { testDatabaseUrl } from "./global-setup";

const DB_TABLES = [
  "admin_sessions",
  "sessions",
  "notifications",
  "deadlines",
  "stripe_credit_grants",
  "orders",
  "letters",
  "contacts",
  "client_profiles",
  "users",
  "system_settings",
];

export default async function globalTeardown() {
  const pool = new Pool({ connectionString: testDatabaseUrl() });
  try {
    await pool.query(`TRUNCATE TABLE ${DB_TABLES.map((name) => `"${name}"`).join(", ")} RESTART IDENTITY CASCADE`);
    console.log("Removed synthetic PostAI fixture and test data from the isolated test database.");
  } finally {
    await pool.end();
  }
}
