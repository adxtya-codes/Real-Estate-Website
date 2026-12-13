import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";
import { propertyInputSchema, fieldErrorsOf } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Public: the listings the marketing site reads. */
export async function GET() {
    try {
        const properties = await prisma.property.findMany({
            orderBy: { createdAt: "desc" },
        });
        return NextResponse.json(properties);
    } catch (error) {
        console.error("[api/properties] GET failed:", error);
        return NextResponse.json({ error: "Failed to fetch properties" }, { status: 500 });
    }
}

/** Admin only. */
export async function POST(req: Request) {
    const guard = await requireAdmin();
    if (!guard.ok) return guard.response;

    let body: unknown;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
    }

    const parsed = propertyInputSchema.safeParse(body);
    if (!parsed.success) {
        return NextResponse.json(
            { error: "Validation failed", fieldErrors: fieldErrorsOf(parsed.error) },
            { status: 400 }
        );
    }

    try {
        const property = await prisma.property.create({ data: parsed.data });
        return NextResponse.json(property, { status: 201 });
    } catch (error) {
        console.error("[api/properties] POST failed:", error);
        return NextResponse.json({ error: "Failed to create property" }, { status: 500 });
    }
}
