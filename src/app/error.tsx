"use client";

import { Button } from "@/components/ui/Button";

export default function GlobalError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    return (
        <main className="min-h-screen bg-brand-blue flex items-center justify-center px-6">
            <div className="glass max-w-lg w-full p-10 rounded-[2.5rem] text-center space-y-6">
                <h1 className="text-2xl font-poppins font-bold text-white">Something went wrong</h1>
                <p className="text-white/60 text-sm">
                    This page could not load its data. If you are running the demo locally, check that
                    the database is reachable and that the seed has been run.
                </p>
                {error.digest && (
                    <p className="text-white/30 text-xs font-mono">Reference: {error.digest}</p>
                )}
                <Button variant="gold" onClick={reset} className="rounded-xl">
                    Try again
                </Button>
            </div>
        </main>
    );
}
