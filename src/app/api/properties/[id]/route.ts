import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";
import { propertyUpdateSchema, fieldErrorsOf } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(
    _req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    try {
        const property = await prisma.property.findUnique({ where: { id } });
        if (!property) {
            return NextResponse.json({ error: "Property not found" }, { status: 404 });
        }
        return NextResponse.json(property);
    } catch (error) {
        console.error("[api/properties/:id] GET failed:", error);
        return NextResponse.json({ error: "Failed to fetch property" }, { status: 500 });
    }
}

/** Admin only. */
export async function PUT(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const guard = await requireAdmin();
    if (!guard.ok) return guard.response;

    const { id } = await params;

    let body: unknown;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
    }

    const parsed = propertyUpdateSchema.safeParse(body);
    if (!parsed.success) {
        return NextResponse.json(
            { error: "Validation failed", fieldErrors: fieldErrorsOf(parsed.error) },
            { status: 400 }
        );
    }

    try {
        const existing = await prisma.property.findUnique({ where: { id } });
        if (!existing) {
            return NextResponse.json({ error: "Property not found" }, { status: 404 });
        }
        const property = await prisma.property.update({ where: { id }, data: parsed.data });
        return NextResponse.json(property);
    } catch (error) {
        console.error("[api/properties/:id] PUT failed:", error);
        return NextResponse.json({ error: "Failed to update property" }, { status: 500 });
    }
}

/** Admin only. */
export async function DELETE(
    _req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const guard = await requireAdmin();
    if (!guard.ok) return guard.response;

    const { id } = await params;
    try {
        const existing = await prisma.property.findUnique({ where: { id } });
        if (!existing) {
            return NextResponse.json({ error: "Property not found" }, { status: 404 });
        }
        await prisma.property.delete({ where: { id } });
        return NextResponse.json({ message: "Property deleted" });
    } catch (error) {
        console.error("[api/properties/:id] DELETE failed:", error);
        return NextResponse.json({ error: "Failed to delete property" }, { status: 500 });
    }
}
