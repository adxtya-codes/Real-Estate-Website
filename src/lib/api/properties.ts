import prisma from "@/lib/prisma";

/**
 * Server-side data access for the public marketing pages.
 * Errors are logged and surfaced (an empty list would hide a broken database).
 */
export async function getProperties() {
    try {
        return await prisma.property.findMany({
            orderBy: { createdAt: "desc" },
        });
    } catch (error) {
        console.error("[lib/api/properties] getProperties failed:", error);
        throw new Error("Could not load listings");
    }
}

export async function getFeaturedProperties() {
    try {
        return await prisma.property.findMany({
            where: { isFeatured: true },
            orderBy: { createdAt: "desc" },
            take: 6,
        });
    } catch (error) {
        console.error("[lib/api/properties] getFeaturedProperties failed:", error);
        throw new Error("Could not load featured listings");
    }
}

export async function getPropertyById(id: string) {
    try {
        return await prisma.property.findUnique({
            where: { id },
        });
    } catch (error) {
        console.error("[lib/api/properties] getPropertyById failed:", error);
        throw new Error("Could not load property");
    }
}
