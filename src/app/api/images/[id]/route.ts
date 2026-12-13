import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Serves an uploaded listing image from Postgres. Public: listings are public. */
export async function GET(
    _req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;

    try {
        const image = await prisma.image.findUnique({
            where: { id },
            select: { data: true, mimeType: true, byteSize: true },
        });

        if (!image) {
            return NextResponse.json({ error: "Image not found" }, { status: 404 });
        }

        return new NextResponse(new Uint8Array(image.data), {
            status: 200,
            headers: {
                "Content-Type": image.mimeType,
                "Content-Length": String(image.byteSize),
                "Cache-Control": "public, max-age=31536000, immutable",
            },
        });
    } catch (error) {
        console.error("[api/images/:id] GET failed:", error);
        return NextResponse.json({ error: "Failed to load image" }, { status: 500 });
    }
}
