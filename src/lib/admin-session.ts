import { redirect } from "next/navigation";
import { auth } from "@/auth";

/**
 * Server-side guard for /admin pages. The middleware already blocks signed-out
 * visitors; this also rejects a signed-in account without the ADMIN role and
 * gives each admin page a typed session.
 */
export async function requireAdminPage() {
    const session = await auth();
    const user = session?.user as
        | { id?: string; email?: string | null; name?: string | null; role?: string }
        | undefined;

    if (!session?.user || user?.role !== "ADMIN") {
        redirect("/admin/login");
    }

    return session;
}
