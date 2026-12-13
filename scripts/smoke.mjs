#!/usr/bin/env node
/**
 * Smoke tests for the Real Estate demo.
 *
 * Run against a server that is already up:
 *   SMOKE_BASE_URL=http://localhost:3000 npm run test:smoke
 *   SMOKE_BASE_URL=https://realtordemo-main.vercel.app npm run test:smoke
 *
 * If ADMIN_EMAIL and ADMIN_PASSWORD are set, the script also signs in and
 * checks that the inquiry it just created is visible in the admin inbox.
 */
import { PrismaClient } from "@prisma/client";

const BASE = (process.env.SMOKE_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

let passed = 0;
let failed = 0;
const failures = [];

function check(name, condition, detail = "") {
    if (condition) {
        passed++;
        console.log(`  PASS  ${name}`);
    } else {
        failed++;
        failures.push(name);
        console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
    }
}

async function json(res) {
    try {
        return await res.json();
    } catch {
        return null;
    }
}

async function signIn() {
    const csrfRes = await fetch(`${BASE}/api/auth/csrf`);
    const { csrfToken } = await json(csrfRes);
    if (!csrfToken) throw new Error("No CSRF token from /api/auth/csrf");

    const csrfCookies = csrfRes.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");

    const body = new URLSearchParams({
        csrfToken,
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
        callbackUrl: `${BASE}/admin`,
    });

    const res = await fetch(`${BASE}/api/auth/callback/credentials`, {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Cookie: csrfCookies,
        },
        body,
        redirect: "manual",
    });

    const location = res.headers.get("location") || "";
    if (location.includes("error=")) {
        throw new Error(`Sign-in rejected: ${location}`);
    }

    const all = [
        ...csrfCookies.split("; "),
        ...res.headers.getSetCookie().map((c) => c.split(";")[0]),
    ].filter(Boolean);

    const session = all.find((c) => c.includes("session-token"));
    if (!session) throw new Error(`Sign-in returned no session cookie (status ${res.status})`);

    const cookie = all.filter((c) => !c.includes("callback-url")).join("; ");
    return cookie;
}

async function main() {
    console.log(`Smoke tests against ${BASE}\n`);

    // ---- Public listings -------------------------------------------------
    const listRes = await fetch(`${BASE}/api/properties`);
    const list = await json(listRes);
    check("GET /api/properties returns 200", listRes.status === 200, `status ${listRes.status}`);
    check("GET /api/properties returns a non-empty array", Array.isArray(list) && list.length > 0,
        `got ${Array.isArray(list) ? `${list.length} items` : typeof list}`);

    const first = Array.isArray(list) ? list[0] : null;
    if (first) {
        const detailRes = await fetch(`${BASE}/api/properties/${first.id}`);
        const detail = await json(detailRes);
        check("GET /api/properties/:id returns 200", detailRes.status === 200, `status ${detailRes.status}`);
        check("Detail payload matches the listing", detail?.id === first.id);
    } else {
        check("GET /api/properties/:id returns 200", false, "no listing to check");
    }

    const homeRes = await fetch(`${BASE}/`);
    const homeHtml = await homeRes.text();
    check("Homepage renders (200)", homeRes.status === 200, `status ${homeRes.status}`);
    const featuredTitles = (Array.isArray(list) ? list : []).filter((p) => p.isFeatured).map((p) => p.title);
    check("Homepage renders real seeded listings",
        featuredTitles.length > 0 && featuredTitles.some((title) => homeHtml.includes(title)),
        `${featuredTitles.length} featured listing titles checked`);

    const propertiesPage = await fetch(`${BASE}/properties`);
    check("Listings page renders (200)", propertiesPage.status === 200, `status ${propertiesPage.status}`);

    // ---- Unauthorised admin writes --------------------------------------
    const newProperty = {
        title: "Smoke test listing",
        description: "This payload should never be written by an anonymous caller.",
        price: "INR 1", location: "Test", city: "Test", type: "Villa", bhk: "1 BHK",
        images: "/images/properties/prop-1.jpg", features: "Test",
        isFeatured: false, status: "AVAILABLE",
    };

    const anonCreate = await fetch(`${BASE}/api/properties`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newProperty),
    });
    check("POST /api/properties without a session is rejected (401)",
        anonCreate.status === 401, `status ${anonCreate.status}`);

    const forgedCreate = await fetch(`${BASE}/api/properties`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Cookie: "authjs.session-token=forged-token-value",
        },
        body: JSON.stringify(newProperty),
    });
    check("POST /api/properties with a forged cookie is rejected (401)",
        forgedCreate.status === 401, `status ${forgedCreate.status}`);

    if (first) {
        const anonUpdate = await fetch(`${BASE}/api/properties/${first.id}`, {
            method: "PUT", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: "Hijacked listing" }),
        });
        check("PUT /api/properties/:id without a session is rejected (401)",
            anonUpdate.status === 401, `status ${anonUpdate.status}`);

        const anonDelete = await fetch(`${BASE}/api/properties/${first.id}`, { method: "DELETE" });
        check("DELETE /api/properties/:id without a session is rejected (401)",
            anonDelete.status === 401, `status ${anonDelete.status}`);
    }

    const anonLeads = await fetch(`${BASE}/api/leads`);
    check("GET /api/leads (admin inbox) without a session is rejected (401)",
        anonLeads.status === 401, `status ${anonLeads.status}`);

    const form = new FormData();
    form.append("files", new Blob([Buffer.from([0xff, 0xd8, 0xff, 0xdb])], { type: "image/jpeg" }), "x.jpg");
    const anonUpload = await fetch(`${BASE}/api/upload`, { method: "POST", body: form });
    check("POST /api/upload without a session is rejected (401)",
        anonUpload.status === 401, `status ${anonUpload.status}`);

    // ---- Inquiry validation ---------------------------------------------
    const badLead = await fetch(`${BASE}/api/leads`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "A", email: "not-an-email", phone: "1", message: "hi" }),
    });
    const badLeadBody = await json(badLead);
    check("POST /api/leads with invalid input is rejected (400)", badLead.status === 400,
        `status ${badLead.status}`);
    check("Invalid inquiry returns per-field errors",
        Boolean(badLeadBody?.fieldErrors && Object.keys(badLeadBody.fieldErrors).length > 0),
        JSON.stringify(badLeadBody));

    // ---- Inquiry lands in the inbox -------------------------------------
    const stamp = Date.now();
    const email = `smoke-${stamp}@example.com`;
    const leadRes = await fetch(`${BASE}/api/leads`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            name: "Smoke Test",
            email,
            phone: "+91 90000 00000",
            message: "Automated smoke test inquiry. Safe to delete.",
            propertyId: first?.id ?? null,
        }),
    });
    const leadBody = await json(leadRes);
    check("POST /api/leads with valid input is accepted (201)", leadRes.status === 201,
        `status ${leadRes.status}`);

    if (leadBody?.id && process.env.DATABASE_URL) {
        const prisma = new PrismaClient();
        try {
            const stored = await prisma.lead.findUnique({ where: { id: leadBody.id } });
            check("Inquiry is persisted in the database", Boolean(stored) && stored.email === email);
        } finally {
            await prisma.$disconnect();
        }
    } else if (!leadBody?.id) {
        check("Inquiry is persisted in the database", false, "no lead id returned");
    } else {
        console.log("  SKIP  direct database check (DATABASE_URL not set)");
    }

    // ---- Admin inbox (only with credentials) ----------------------------
    if (ADMIN_EMAIL && ADMIN_PASSWORD) {
        try {
            const cookie = await signIn();
            const inbox = await fetch(`${BASE}/api/leads`, { headers: { Cookie: cookie } });
            const leads = await json(inbox);
            check("Admin can read the lead inbox (200)", inbox.status === 200, `status ${inbox.status}`);
            check("The new inquiry appears in the admin inbox",
                Array.isArray(leads) && leads.some((l) => l.email === email));

            const adminCreate = await fetch(`${BASE}/api/properties`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Cookie: cookie },
                body: JSON.stringify({ ...newProperty, title: "Smoke test listing (delete me)" }),
            });
            check("Admin can create a listing (201)", adminCreate.status === 201,
                `status ${adminCreate.status}`);
            const created = await json(adminCreate);
            if (created?.id) {
                const cleanup = await fetch(`${BASE}/api/properties/${created.id}`, {
                    method: "DELETE", headers: { Cookie: cookie },
                });
                check("Admin can delete the listing it created (200)", cleanup.status === 200,
                    `status ${cleanup.status}`);
            }
        } catch (error) {
            check("Admin sign-in works", false, error.message);
        }
    } else {
        console.log("  SKIP  admin inbox checks (ADMIN_EMAIL / ADMIN_PASSWORD not set)");
    }

    console.log(`\n${passed} passed, ${failed} failed`);
    if (failed > 0) {
        console.log(`Failures: ${failures.join(", ")}`);
        process.exit(1);
    }
}

main().catch((error) => {
    console.error("\nSmoke run crashed:", error);
    process.exit(1);
});
