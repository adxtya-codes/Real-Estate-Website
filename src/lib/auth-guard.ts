import { NextResponse } from "next/server";
import { auth } from "@/auth";

export type AdminGuard =
    | { ok: true; user: { id: string; email?: string | null; name?: string | null; role: string } }
    | { ok: false; response: NextResponse };

/**
 * Server-side authorization for every write route.
 *
 * The admin UI is not the security boundary: anyone can call these endpoints
 * directly, so each handler must call this before touching the database.
 * 401 = not signed in, 403 = signed in without the ADMIN role.
 */
export async function requireAdmin(): Promise<AdminGuard> {
    const session = await auth();
    const user = session?.user as
        | { id?: string; email?: string | null; name?: string | null; role?: string }
        | undefined;

    if (!session || !user) {
        return {
            ok: false,
            response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
        };
    }

    if (user.role !== "ADMIN") {
        return {
            ok: false,
            response: NextResponse.json({ error: "Forbidden: admin role required" }, { status: 403 }),
        };
    }

    return {
        ok: true,
        user: {
            id: user.id ?? "",
            email: user.email,
            name: user.name,
            role: user.role,
        },
    };
}
