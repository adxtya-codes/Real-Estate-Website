"use client";

import { useState } from "react";
import { User, Mail, Phone, MessageSquare, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface PropertyInquiryFormProps {
    propertyId: string;
}

type FieldErrors = Record<string, string>;

export default function PropertyInquiryForm({ propertyId }: PropertyInquiryFormProps) {
    const [loading, setLoading] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

    const [formData, setFormData] = useState({
        name: "",
        email: "",
        phone: "",
        message: "I'm interested in this property...",
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError("");
        setFieldErrors({});

        try {
            const res = await fetch("/api/leads", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...formData, propertyId }),
            });

            const payload = await res.json().catch(() => ({}));

            if (!res.ok) {
                // Show the real reason the server rejected the inquiry.
                if (payload?.fieldErrors && typeof payload.fieldErrors === "object") {
                    setFieldErrors(payload.fieldErrors as FieldErrors);
                }
                setError(
                    payload?.error === "Validation failed"
                        ? "Please fix the highlighted fields and try again."
                        : payload?.error || "Could not send your inquiry. Please try again."
                );
                return;
            }

            setSubmitted(true);
        } catch {
            setError("Could not reach the server. Check your connection and try again.");
        } finally {
            setLoading(false);
        }
    };

    const inputClass = (field: keyof FieldErrors | string) =>
        `w-full bg-white/5 border rounded-xl py-3 pl-12 pr-4 text-white text-sm outline-none transition-colors ${
            fieldErrors[field] ? "border-red-500/60" : "border-white/10 focus:border-brand-gold/50"
        }`;

    if (submitted) {
        return (
            <div className="bg-green-500/10 border border-green-500/20 rounded-3xl p-8 text-center space-y-4">
                <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center text-green-500 mx-auto">
                    <CheckCircle2 size={32} />
                </div>
                <h3 className="text-xl font-bold text-white">Inquiry sent</h3>
                <p className="text-white/60 text-sm">
                    Your inquiry is in the demo lead inbox. This is a portfolio demo, so no one will actually call you.
                </p>
                <Button
                    variant="outline"
                    onClick={() => setSubmitted(false)}
                    className="border-white/10 text-white/60"
                >
                    Send another inquiry
                </Button>
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30" size={18} />
                <input
                    type="text"
                    placeholder="Full Name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className={inputClass("name")}
                    aria-invalid={Boolean(fieldErrors.name)}
                />
                {fieldErrors.name && <p className="text-red-400 text-xs mt-1 ml-1">{fieldErrors.name}</p>}
            </div>
            <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30" size={18} />
                <input
                    type="email"
                    placeholder="Email Address"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className={inputClass("email")}
                    aria-invalid={Boolean(fieldErrors.email)}
                />
                {fieldErrors.email && <p className="text-red-400 text-xs mt-1 ml-1">{fieldErrors.email}</p>}
            </div>
            <div className="relative">
                <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30" size={18} />
                <input
                    type="tel"
                    placeholder="Phone Number"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className={inputClass("phone")}
                    aria-invalid={Boolean(fieldErrors.phone)}
                />
                {fieldErrors.phone && <p className="text-red-400 text-xs mt-1 ml-1">{fieldErrors.phone}</p>}
            </div>
            <div className="relative">
                <MessageSquare className="absolute left-4 top-4 text-white/30" size={18} />
                <textarea
                    rows={4}
                    placeholder="Message"
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    className={`${inputClass("message")} resize-none`}
                    aria-invalid={Boolean(fieldErrors.message)}
                />
                {fieldErrors.message && <p className="text-red-400 text-xs mt-1 ml-1">{fieldErrors.message}</p>}
            </div>

            {error && (
                <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/20 rounded-xl p-3">
                    <AlertCircle size={16} className="text-red-400 shrink-0 mt-0.5" />
                    <p className="text-red-300 text-xs">{error}</p>
                </div>
            )}

            <Button
                type="submit"
                variant="gold"
                disabled={loading}
                className="w-full rounded-xl py-6 font-bold text-base mt-2 shadow-lg shadow-brand-gold/20 flex items-center justify-center gap-2"
            >
                {loading ? <Loader2 className="animate-spin" /> : "Schedule a Visit"}
            </Button>
        </form>
    );
}
