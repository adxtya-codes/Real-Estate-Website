import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";

export const authConfig = {
    trustHost: true,
    providers: [
        Credentials({
            name: "Credentials",
            credentials: {
                email: { label: "Email", type: "email" },
                password: { label: "Password", type: "password" },
            },
            async authorize(credentials) {
                if (!credentials?.email || !credentials?.password) return null;

                const user = await prisma.user.findUnique({
                    where: { email: String(credentials.email).trim().toLowerCase() },
                });

                if (!user || !user.password) return null;

                const isPasswordCorrect = await bcrypt.compare(
                    String(credentials.password),
                    user.password
                );

                if (!isPasswordCorrect) return null;

                return {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    role: user.role,
                };
            },
        }),
    ],
    pages: {
        signIn: "/admin/login",
    },
    callbacks: {
        /**
         * Route protection for the /admin pages. The API routes do their own
         * check with requireAdmin() because the middleware matcher skips /api.
         */
        authorized({ auth, request: { nextUrl } }) {
            const { pathname } = nextUrl;
            if (!pathname.startsWith("/admin")) return true;

            // The sign-in page itself must stay reachable while logged out.
            if (pathname === "/admin/login") return true;

            const role = (auth?.user as { role?: string } | undefined)?.role;
            return Boolean(auth?.user) && role === "ADMIN";
        },
        async jwt({ token, user }) {
            if (user) {
                token.role = (user as { role?: string }).role;
            }
            return token;
        },
        async session({ session, token }) {
            if (session.user) {
                (session.user as { role?: string }).role = token.role as string | undefined;
            }
            return session;
        },
    },
} satisfies NextAuthConfig;
