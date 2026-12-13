import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

/**
 * Seed script.
 *
 * Everything in here is synthetic: fictional listings, fictional prices and a
 * demo contact block. No real client data, no real personal information.
 *
 * The admin credential is NEVER hardcoded. It comes from the environment:
 *   ADMIN_EMAIL     e.g. admin@example.com
 *   ADMIN_PASSWORD  at least 12 characters
 * Both are required; the script refuses to run without them.
 */
function requireEnv(name: string): string {
    const value = process.env[name]?.trim();
    if (!value) {
        throw new Error(
            `${name} is required. Set it in .env (see .env.example) before running the seed. ` +
                `The seeded admin password is never stored in the repository.`
        );
    }
    return value;
}

async function main() {
    const adminEmail = requireEnv("ADMIN_EMAIL").toLowerCase();
    const adminPassword = requireEnv("ADMIN_PASSWORD");

    if (adminPassword.length < 12) {
        throw new Error("ADMIN_PASSWORD must be at least 12 characters.");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(adminEmail)) {
        throw new Error("ADMIN_EMAIL must be a valid email address.");
    }

    const hashedPassword = await bcrypt.hash(adminPassword, 12);

    const admin = await prisma.user.upsert({
        where: { email: adminEmail },
        update: { password: hashedPassword, role: "ADMIN" },
        create: {
            email: adminEmail,
            name: "Demo Admin",
            password: hashedPassword,
            role: "ADMIN",
        },
    });

    console.log(`Admin account ready: ${admin.email} (role: ${admin.role})`);

    // Idempotent: clear the demo listings and their leads, then re-insert.
    const deleted = await prisma.property.deleteMany({});
    console.log(`Cleared ${deleted.count} existing demo listings`);

    const properties = [
        {
            title: "Luxury Villa in South Delhi",
            description:
                "A five-bedroom villa with a private pool and garden. Premium finishes, home automation and 24/7 security. Fictional listing used for this demo.",
            price: "INR 25 Cr",
            location: "Greater Kailash",
            city: "Delhi",
            type: "Villa",
            bhk: "5 BHK",
            area: "8,500 SqFt",
            bedrooms: "5",
            bathrooms: "6",
            images: "/images/properties/luxury-villa-1.jpg,/images/properties/interior-1.jpg",
            features: "Private Pool, Home Gym, Smart Security, Servant Quarters, Landscape Garden",
            isFeatured: true,
            status: "AVAILABLE",
        },
        {
            title: "Modern Apartment in Gurugram",
            description:
                "Spacious three-bedroom apartment with a skyline view in a gated community with a clubhouse and pool. Fictional listing used for this demo.",
            price: "INR 4.5 Cr",
            location: "Sector 54, Golf Course Road",
            city: "Gurugram",
            type: "Apartment",
            bhk: "3 BHK",
            area: "2,800 SqFt",
            bedrooms: "3",
            bathrooms: "3",
            images: "/images/properties/modern-apt-1.jpg,/images/properties/prop-1.jpg",
            features: "Clubhouse, Swimming Pool, Gated Community, Power Backup, 2 Car Parking",
            isFeatured: true,
            status: "AVAILABLE",
        },
        {
            title: "Premium Penthouse in Mumbai",
            description:
                "Sea-facing penthouse with a private terrace and views of the Arabian Sea. Fictional listing used for this demo.",
            price: "INR 12 Cr",
            location: "Worli",
            city: "Mumbai",
            type: "Apartment",
            bhk: "4 BHK",
            area: "4,200 SqFt",
            bedrooms: "4",
            bathrooms: "5",
            images: "/images/properties/penthouse-1.jpg,/images/properties/prop-3.jpg",
            features: "Sea Facing, Private Terrace, Jacuzzi, Automation, 4 Car Parking",
            isFeatured: true,
            status: "AVAILABLE",
        },
        {
            title: "Contemporary Estate in Bangalore",
            description:
                "Modern architecture with open floor plans and integrated smart home technology. Fictional listing used for this demo.",
            price: "INR 18 Cr",
            location: "Indiranagar",
            city: "Bangalore",
            type: "Villa",
            bhk: "6 BHK",
            area: "6,500 SqFt",
            bedrooms: "6",
            bathrooms: "7",
            images: "/images/properties/modern-house-1.jpg,/images/properties/interior-1.jpg",
            features: "Smart Home, Solar Power, Home Cinema, Wine Cellar",
            isFeatured: true,
            status: "AVAILABLE",
        },
        {
            title: "Skyline View Condominium",
            description:
                "High-rise living with floor-to-ceiling windows and concierge service. Fictional listing used for this demo.",
            price: "INR 5.2 Cr",
            location: "Upper Worli",
            city: "Mumbai",
            type: "Apartment",
            bhk: "3 BHK",
            area: "3,100 SqFt",
            bedrooms: "3",
            bathrooms: "4",
            images: "/images/properties/modern-house-2.jpg,/images/properties/prop-2.jpg",
            features: "Concierge, Infinity Pool, Sky Lounge, Private Elevator",
            isFeatured: false,
            status: "AVAILABLE",
        },
        {
            title: "Seaside Retreat in Goa",
            description:
                "A villa a short walk from the beach, suited to a holiday home. Fictional listing used for this demo.",
            price: "INR 8.5 Cr",
            location: "Anjuna",
            city: "Goa",
            type: "Villa",
            bhk: "4 BHK",
            area: "4,800 SqFt",
            bedrooms: "4",
            bathrooms: "4",
            images: "/images/properties/luxury-villa-2.jpg,/images/properties/house-1.jpg",
            features: "Beach Access, Tropical Garden, Alfresco Dining, Guest House",
            isFeatured: true,
            status: "AVAILABLE",
        },
        {
            title: "Heritage Row House",
            description:
                "A restored heritage home with traditional architecture and modern interiors. Fictional listing used for this demo.",
            price: "INR 6.7 Cr",
            location: "Fort",
            city: "Mumbai",
            type: "Villa",
            bhk: "3 BHK",
            area: "3,500 SqFt",
            bedrooms: "3",
            bathrooms: "3",
            images: "/images/properties/house-1.jpg,/images/properties/interior-1.jpg",
            features: "High Ceilings, Teak Woodwork, Private Courtyard, Modern Kitchen",
            isFeatured: false,
            status: "SOLD",
        },
        {
            title: "Minimalist Studio with View",
            description:
                "A compact studio for urban living with minimalist design and efficient use of space. Fictional listing used for this demo.",
            price: "INR 1.8 Cr",
            location: "Andheri West",
            city: "Mumbai",
            type: "Apartment",
            bhk: "1 BHK",
            area: "850 SqFt",
            bedrooms: "1",
            bathrooms: "1",
            images: "/images/properties/prop-3.jpg,/images/properties/modern-apt-1.jpg",
            features: "Fully Furnished, Smart Lighting, Gym Access, Central Location",
            isFeatured: false,
            status: "AVAILABLE",
        },
        {
            title: "Modern Workspace Office",
            description:
                "Grade A office space suited to a growing team, with conference rooms and parking. Fictional listing used for this demo.",
            price: "INR 4.2 Cr",
            location: "Cyber City",
            city: "Gurugram",
            type: "Office",
            bhk: "Office",
            area: "5,000 SqFt",
            bedrooms: "0",
            bathrooms: "2",
            images: "/images/properties/prop-4.jpg,/images/properties/interior-1.jpg",
            features: "High Speed Internet, 24/7 Access, Ample Parking, Conference Rooms",
            isFeatured: false,
            status: "AVAILABLE",
        },
    ];

    for (const property of properties) {
        await prisma.property.create({ data: property });
    }

    console.log(`Created ${properties.length} fictional demo listings`);
}

main()
    .catch((error) => {
        console.error(error instanceof Error ? error.message : error);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
