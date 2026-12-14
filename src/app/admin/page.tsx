import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { isAdminAuthenticated } from "@/lib/auth/admin";

export const dynamic = "force-dynamic";

/** Only the presence of a verified cookie is rendered. All order data is independently protected. */
export default async function AdminPage() {
  return <AdminDashboard hasSession={await isAdminAuthenticated()} />;
}
