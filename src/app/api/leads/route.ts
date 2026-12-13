import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";
import { leadInputSchema, fieldErrorsOf } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Admin only: the lead inbox. */
export async function GET() {
    const guard = await requireAdmin();
    if (!guard.ok) return guard.response;

    try {
        const leads = await prisma.lead.findMany({
            include: { property: { select: { title: true } } },
            orderBy: { createdAt: "desc" },
        });
        return NextResponse.json(leads);
    } catch (error) {
        console.error("[api/leads] GET failed:", error);
        return NextResponse.json({ error: "Failed to fetch leads" }, { status: 500 });
    }
}

/** Public: the inquiry form on a listing page. Validated server-side. */
export async function POST(req: Request) {
    let body: unknown;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
    }

    const parsed = leadInputSchema.safeParse(body);
    if (!parsed.success) {
        return NextResponse.json(
            { error: "Validation failed", fieldErrors: fieldErrorsOf(parsed.error) },
            { status: 400 }
        );
    }

    const { propertyId, ...rest } = parsed.data;

    try {
        // Only attach a property id that actually exists, so a bad id cannot
        // fail the foreign key and lose the inquiry.
        const property = propertyId
            ? await prisma.property.findUnique({ where: { id: propertyId }, select: { id: true } })
            : null;

        const lead = await prisma.lead.create({
            data: { ...rest, propertyId: property?.id ?? null },
        });

        return NextResponse.json({ id: lead.id, status: lead.status }, { status: 201 });
    } catch (error) {
        console.error("[api/leads] POST failed:", error);
        return NextResponse.json({ error: "Failed to submit inquiry" }, { status: 500 });
    }
}
