import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { ArrowRight } from "lucide-react";

const ROLES = [
    { key: "customer", label: "Customer",  hint: "Browse, order and try-on at your door." },
    { key: "shop",     label: "Shop Owner",hint: "Manage catalog and fulfil doorstep orders." },
    { key: "agent",    label: "Delivery Agent", hint: "Two-way trips + guaranteed reverse-logistics pay." },
    { key: "admin",    label: "Administrator", hint: "Full read/write, escrow ledger, SOS command." },
];

const DEMO_EMAILS = {
    customer: "customer@tryon.dev",
    shop: "shop@tryon.dev",
    agent: "agent@tryon.dev",
    admin: "admin@tryon.dev",
};

export default function Login() {
    const [role, setRole] = useState(null);
    const [email, setEmail] = useState("");
    const [otp, setOtp] = useState("");
    const [devOtp, setDevOtp] = useState(null);
    const [step, setStep] = useState(1); // 1=role, 2=email, 3=otp
    const [busy, setBusy] = useState(false);
    const { signIn } = useAuth();
    const nav = useNavigate();

    const requestOtp = async () => {
        setBusy(true);
        try {
            const r = await api.post("/auth/request-otp", { email, role });
            setDevOtp(r.data.dev_otp || null);
            setStep(3);
            toast.success(`OTP sent to ${email}`);
        } catch (e) {
            toast.error(e?.response?.data?.detail || "Could not send OTP");
        } finally { setBusy(false); }
    };

    const verify = async () => {
        setBusy(true);
        try {
            const u = await signIn({ email, otp_code: otp });
            toast.success(`Welcome, ${u.name}`);
            nav(`/${u.role}`, { replace: true });
        } catch (e) {
            toast.error(e?.response?.data?.detail || "Invalid OTP");
        } finally { setBusy(false); }
    };

    const pickDemo = (r) => {
        setRole(r);
        setEmail(DEMO_EMAILS[r]);
        setStep(2);
    };

    return (
        <div className="min-h-screen bg-paper text-ink">
            {/* Editorial header */}
            <header className="px-6 md:px-12 pt-8 pb-4 flex items-baseline justify-between border-b border-black/10">
                <h1 className="font-serif italic text-3xl md:text-4xl leading-none" data-testid="brand-mark">Doorstep</h1>
                <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-stone hidden md:block">EST. 2026 · Bengaluru</span>
            </header>

            {/* Marquee ticker */}
            <div className="border-b border-black/10 overflow-hidden py-3">
                <div className="ticker-track">
                    {Array.from({ length: 2 }).map((_, i) => (
                        <div key={i} className="flex items-center gap-8 pr-8">
                            {["Ten-Minute Try-On", "Zero Return Fees", "Doorstep Fitting", "Escrow Protected", "Live GPS Tracked", "SOS Guarded"].map((w, j) => (
                                <span key={j} className="font-serif italic text-2xl md:text-4xl whitespace-nowrap">
                                    <span className="mr-3">✦</span>{w}
                                </span>
                            ))}
                        </div>
                    ))}
                </div>
            </div>

            <div className="grid md:grid-cols-12 gap-0">
                {/* LEFT: editorial hero */}
                <div className="md:col-span-7 relative border-b md:border-b-0 md:border-r border-black/10">
                    <div className="px-6 md:px-12 py-10 md:py-16 max-w-2xl">
                        <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-stone">Issue 001 — the fitting-room, delivered</div>
                        <h2 className="mt-6 font-serif text-5xl sm:text-6xl md:text-7xl leading-[0.95] tracking-tight">
                            Try it on.<br />
                            <em className="not-italic underline decoration-[3px] underline-offset-8">Or send it back.</em><br />
                            <span className="opacity-70">Ten minutes flat.</span>
                        </h2>
                        <p className="mt-8 max-w-md text-base leading-relaxed text-stone">
                            Doorstep is a hyper-local marketplace for local fashion retail. The agent waits at your door
                            for ten minutes while you try. Keep what fits — return the rest, hold released.
                        </p>
                        <img
                            src="https://images.unsplash.com/photo-1549291501-ecf9d358cf99?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85"
                            alt="Editorial fashion"
                            className="mt-10 w-full max-w-lg aspect-[4/5] object-cover grayscale-[0.15]"
                        />
                    </div>
                </div>

                {/* RIGHT: auth flow */}
                <div className="md:col-span-5 px-6 md:px-12 py-10 md:py-16">
                    <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-stone">Access</div>
                    <h3 className="mt-3 font-serif text-3xl md:text-4xl leading-tight">Sign in.</h3>

                    {step === 1 && (
                        <div className="mt-8 space-y-3" data-testid="role-picker">
                            {ROLES.map((r) => (
                                <button
                                    key={r.key}
                                    data-testid={`role-pick-${r.key}`}
                                    onClick={() => pickDemo(r.key)}
                                    className="group w-full flex items-center justify-between border-b border-ink py-4 text-left hover:pl-2 transition-all"
                                >
                                    <div>
                                        <div className="font-heading uppercase tracking-[0.2em] text-sm">{r.label}</div>
                                        <div className="text-stone text-xs mt-1">{r.hint}</div>
                                    </div>
                                    <ArrowRight className="w-4 h-4 opacity-40 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
                                </button>
                            ))}
                            <div className="pt-6 text-xs text-stone font-mono">
                                Demo emails auto-fill on select. OTP appears on screen in dev mode.
                            </div>
                        </div>
                    )}

                    {step === 2 && (
                        <div className="mt-8">
                            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-stone">Role · {role}</div>
                            <label className="block mt-6 text-xs uppercase tracking-[0.25em] text-stone">Email</label>
                            <input
                                data-testid="login-email-input"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="mt-2 w-full border-b-2 border-ink bg-transparent py-4 text-2xl font-mono focus:outline-none focus:border-volt"
                                placeholder="you@doorstep.dev"
                                autoFocus
                            />
                            <div className="flex items-center gap-6 mt-8">
                                <button
                                    data-testid="login-back-btn"
                                    onClick={() => setStep(1)}
                                    className="text-xs uppercase tracking-[0.25em] opacity-60"
                                >
                                    ← Back
                                </button>
                                <button
                                    data-testid="login-request-otp-btn"
                                    disabled={!email || busy}
                                    onClick={requestOtp}
                                    className="ml-auto bg-ink text-white px-8 py-4 font-heading uppercase tracking-[0.25em] text-xs hover:bg-neutral-900 disabled:opacity-50"
                                >
                                    {busy ? "Sending…" : "Send OTP →"}
                                </button>
                            </div>
                        </div>
                    )}

                    {step === 3 && (
                        <div className="mt-8">
                            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-stone">
                                OTP sent to {email}
                            </div>
                            {devOtp && (
                                <div className="mt-4 border border-ink p-3 font-mono text-sm" data-testid="dev-otp-banner">
                                    <span className="text-stone">DEV OTP:</span> <b>{devOtp}</b>
                                </div>
                            )}
                            <label className="block mt-6 text-xs uppercase tracking-[0.25em] text-stone">6-digit code</label>
                            <input
                                data-testid="login-otp-input"
                                value={otp}
                                onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
                                className="mt-2 w-full border-b-2 border-ink bg-transparent py-4 text-3xl font-mono tracking-[0.5em] focus:outline-none focus:border-volt"
                                placeholder="000000"
                                autoFocus
                            />
                            <div className="flex items-center gap-6 mt-8">
                                <button onClick={() => setStep(2)} className="text-xs uppercase tracking-[0.25em] opacity-60">← Change email</button>
                                <button
                                    data-testid="login-verify-btn"
                                    disabled={otp.length !== 6 || busy}
                                    onClick={verify}
                                    className="ml-auto bg-ink text-white px-8 py-4 font-heading uppercase tracking-[0.25em] text-xs hover:bg-neutral-900 disabled:opacity-50"
                                >
                                    {busy ? "Verifying…" : "Enter →"}
                                </button>
                            </div>
                            <div className="mt-6 text-xs text-stone">
                                Didn't receive? <button className="editorial-link" onClick={requestOtp}>Re-send</button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <footer className="border-t border-black/10 mt-16 px-6 md:px-12 py-6 flex items-center justify-between text-xs text-stone font-mono uppercase tracking-widest">
                <span>Doorstep · The fitting room at your door.</span>
                <span>Bengaluru → India · MVP</span>
            </footer>
        </div>
    );
}
