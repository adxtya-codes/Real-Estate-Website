import { z } from "zod";

const trimmed = (min: number, max: number, label: string) =>
    z
        .string()
        .trim()
        .min(min, `${label} must be at least ${min} characters`)
        .max(max, `${label} must be at most ${max} characters`);

export const propertyInputSchema = z.object({
    title: trimmed(5, 200, "Title"),
    description: trimmed(20, 5000, "Description"),
    price: trimmed(1, 50, "Price"),
    location: trimmed(1, 120, "Location"),
    city: trimmed(1, 80, "City"),
    type: trimmed(1, 50, "Property type"),
    bhk: trimmed(1, 40, "BHK"),
    bedrooms: z.string().trim().max(20).optional().nullable(),
    bathrooms: z.string().trim().max(20).optional().nullable(),
    area: z.string().trim().max(60).optional().nullable(),
    images: trimmed(1, 4000, "At least one image"),
    features: trimmed(1, 2000, "Features"),
    isFeatured: z.boolean().optional().default(false),
    status: z.enum(["AVAILABLE", "SOLD", "RENTED"]).optional().default("AVAILABLE"),
});

export const propertyUpdateSchema = propertyInputSchema.partial();

export const leadInputSchema = z.object({
    name: trimmed(2, 100, "Name"),
    email: z
        .string()
        .trim()
        .min(3, "Email is required")
        .max(254)
        .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "Enter a valid email address"),
    phone: z
        .string()
        .trim()
        .min(7, "Phone number is too short")
        .max(20, "Phone number is too long")
        .regex(/^[+0-9()\-\s]{7,20}$/, "Enter a valid phone number"),
    message: trimmed(10, 2000, "Message"),
    propertyId: z.string().trim().min(1).max(64).optional().nullable(),
});

export type PropertyInput = z.infer<typeof propertyInputSchema>;
export type LeadInput = z.infer<typeof leadInputSchema>;

/** Turn a ZodError into { field: message } without depending on a Zod major version. */
export function fieldErrorsOf(error: z.ZodError): Record<string, string> {
    const fieldErrors: Record<string, string> = {};
    for (const issue of error.issues) {
        const key = issue.path.length ? issue.path.join(".") : "_form";
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return fieldErrors;
}
