import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

const MAX_BYTES = 4 * 1024 * 1024; // 4 MB per image
const MAX_FILES = 6;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

/**
 * Real upload: the bytes are validated, stored in Postgres and served back
 * from /api/images/<id>. See the README for why the demo does not use an
 * object store, and what to change in production.
 */
export async function POST(req: NextRequest) {
    const guard = await requireAdmin();
    if (!guard.ok) return guard.response;

    let formData: FormData;
    try {
        formData = await req.formData();
    } catch {
        return NextResponse.json({ error: "Expected multipart/form-data" }, { status: 400 });
    }

    const files = formData.getAll("files").filter((f): f is File => f instanceof File);

    if (files.length === 0) {
        return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }
    if (files.length > MAX_FILES) {
        return NextResponse.json(
            { error: `Upload at most ${MAX_FILES} images at a time` },
            { status: 400 }
        );
    }

    for (const file of files) {
        if (!ALLOWED.has(file.type)) {
            return NextResponse.json(
                { error: `${file.name}: only JPEG, PNG, WebP or AVIF images are allowed` },
                { status: 415 }
            );
        }
        if (file.size > MAX_BYTES) {
            return NextResponse.json(
                { error: `${file.name}: images must be 4 MB or smaller` },
                { status: 413 }
            );
        }
        if (file.size === 0) {
            return NextResponse.json({ error: `${file.name}: file is empty` }, { status: 400 });
        }
    }

    try {
        const paths: string[] = [];
        for (const file of files) {
            const buffer = Buffer.from(await file.arrayBuffer());
            const image = await prisma.image.create({
                data: {
                    mimeType: file.type,
                    byteSize: buffer.byteLength,
                    data: buffer,
                },
                select: { id: true },
            });
            paths.push(`/api/images/${image.id}`);
        }
        return NextResponse.json({ paths });
    } catch (error) {
        console.error("[api/upload] failed:", error);
        return NextResponse.json({ error: "Upload failed" }, { status: 500 });
    }
}
