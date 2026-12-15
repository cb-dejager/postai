import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { users } from "../src/db/schema";
import { verifyPassword } from "../src/lib/auth/password";
import { ensureDemoClientProfiles, ensureDemoData } from "../src/lib/seed";
import { validateLocalTestDatabaseUrl } from "./global-setup";

async function main() {
  const rawConnectionString = process.env.DATABASE_URL;
  if (!rawConnectionString) throw new Error("DATABASE_URL is required.");
  const connectionString = validateLocalTestDatabaseUrl(rawConnectionString);
  process.env.DATABASE_URL = connectionString;
  await ensureDemoData();
  const [demoUser] = await db.select().from(users).where(eq(users.email, "demo@postai.app")).limit(1);
  if (!demoUser || !(await verifyPassword("demo1234", demoUser.passwordHash))) {
    throw new Error("The isolated test database does not contain the expected PostAI demo account.");
  }
  await ensureDemoClientProfiles(demoUser.id, demoUser.email);
  console.log("Seeded the PostAI demo user and fixtures into the isolated local test database.");
}

main().then(() => process.exit(0)).catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
