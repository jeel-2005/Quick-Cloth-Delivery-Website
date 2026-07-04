import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { ArrowRight, Shirt, Timer as TimerIcon, MapPin, ShieldAlert, Sparkles } from "lucide-react";

const LOGO_URL = "https://customer-assets.emergentagent.com/job_wear-now-pay/artifacts/srxcd7yn_WhatsApp%20Image%202026-07-04%20at%207.23.52%20PM.jpeg";

const ROLES = [
    { key: "customer", label: "Customer",         hint: "Browse, order, try at your door.", bg: "bg-[#FF7A00]",  text: "text-white", icon: Shirt,      tilt: "hover:-rotate-1" },
    { key: "shop",     label: "Shop Owner",       hint: "Manage catalog and fulfil orders.", bg: "bg-[#0F2540]",  text: "text-white", icon: Sparkles,   tilt: "hover:rotate-1" },
    { key: "agent",    label: "Delivery Agent",   hint: "Two-way trips + guaranteed pay.",    bg: "bg-[#FFD84D]",  text: "text-[#0F2540]", icon: MapPin, tilt: "hover:-rotate-1" },
    { key: "admin",    label: "Administrator",    hint: "Escrow, SOS, full control.",         bg: "bg-[#F5F1EA]",  text: "text-[#0F2540]", icon: ShieldAlert, tilt: "hover:rotate-1" },
];

const DEMO_EMAILS = {
    customer: "customer@tryon.dev",
    shop: "shop@tryon.dev",
    agent: "agent@tryon.dev",
    admin: "admin@tryon.dev",
};

const FEATURES = [
    { title: "10-min try-on",  desc: "The agent waits at your door.",       bg: "bg-[#FF7A00]", text: "text-white",     shadow: "shadow-[8px_8px_0_0_#0F2540]", icon: TimerIcon },
    { title: "Escrow protected", desc: "Card held, not charged. Ever.",     bg: "bg-[#0F2540]", text: "text-white",     shadow: "shadow-[8px_8px_0_0_#FF7A00]", icon: Sparkles  },
    { title: "Live GPS run",   desc: "Track the agent, minute-by-minute.",  bg: "bg-[#FFD84D]", text: "text-[#0F2540]", shadow: "shadow-[8px_8px_0_0_#0F2540]", icon: MapPin    },
    { title: "SOS guarded",    desc: "Panic button → admin + local help.",  bg: "bg-[#0F2540]", text: "text-white",     shadow: "shadow-[8px_8px_0_0_#FFD84D]", icon: ShieldAlert },
];

export default function Login() {
    const [role, setRole] = useState(null);
    const [email, setEmail] = useState("");
    const [otp, setOtp] = useState("");
    const [devOtp, setDevOtp] = useState(null);
    const [step, setStep] = useState(1);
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
        <div className="relative min-h-screen bg-[#F5F1EA] text-[#0F2540] overflow-x-hidden">
            {/* Floating decorative blobs */}
            <div className="pointer-events-none fixed -top-32 -right-32 w-[520px] h-[520px] rounded-full bg-[#FF7A00]/30 blur-3xl animate-[float_10s_ease-in-out_infinite]" />
            <div className="pointer-events-none fixed top-1/3 -left-40 w-[420px] h-[420px] rounded-full bg-[#FFD84D]/40 blur-3xl animate-[float_14s_ease-in-out_infinite_reverse]" />
            <div className="pointer-events-none fixed bottom-0 right-1/4 w-[320px] h-[320px] rounded-full bg-[#0F2540]/10 blur-3xl animate-[float_18s_ease-in-out_infinite]" />

            {/* Header */}
            <header className="relative z-10 px-6 md:px-12 pt-6 pb-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <img src={LOGO_URL} alt="Trialrun" className="w-14 h-14 object-contain drop-shadow-[4px_4px_0_rgba(15,37,64,0.15)]" data-testid="brand-logo" />
                    <div>
                        <div className="font-heading font-black text-2xl leading-none tracking-tight" data-testid="brand-mark">
                            Trial<span className="text-[#FF7A00]">run</span>
                        </div>
                        <div className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#0F2540]/60 mt-1">Try it. Or send it back.</div>
                    </div>
                </div>
                <div className="hidden md:flex items-center gap-3 bg-white border-2 border-[#0F2540] px-4 py-2 shadow-[4px_4px_0_0_#FF7A00] rounded-full">
                    <MapPin className="w-3 h-3 text-[#FF7A00]" />
                    <span className="font-mono text-[10px] uppercase tracking-[0.3em]">Est. 2026 · Vadodara</span>
                </div>
            </header>

            {/* Ticker */}
            <div className="relative z-10 border-y-2 border-[#0F2540] overflow-hidden py-3 bg-[#0F2540] text-[#FFD84D]">
                <div className="ticker-track">
                    {Array.from({ length: 2 }).map((_, i) => (
                        <div key={i} className="flex items-center gap-10 pr-10">
                            {["Ten-Minute Try-On", "Doorstep Fitting", "Escrow Protected", "Live GPS Tracked", "SOS Guarded", "Vadodara → India"].map((w, j) => (
                                <span key={j} className="font-heading font-black uppercase text-2xl md:text-3xl whitespace-nowrap tracking-tight">
                                    <span className="text-[#FF7A00] mr-3">◆</span>{w}
                                </span>
                            ))}
                        </div>
                    ))}
                </div>
            </div>

            <div className="relative z-10 grid md:grid-cols-12 gap-10 px-6 md:px-12 py-12">
                {/* LEFT: hero + feature boxes */}
                <div className="md:col-span-7 space-y-10">
                    <div>
                        <div className="inline-flex items-center gap-2 bg-white border-2 border-[#0F2540] px-3 py-1 shadow-[4px_4px_0_0_#FF7A00]">
                            <Sparkles className="w-3 h-3 text-[#FF7A00]" />
                            <span className="font-heading font-bold text-[11px] uppercase tracking-[0.2em]">Fitting room · at your door</span>
                        </div>
                        <h2 className="mt-6 font-serif text-5xl sm:text-6xl md:text-7xl leading-[0.95] tracking-tight" data-testid="hero-title">
                            Try it on.<br />
                            <span className="text-[#FF7A00] italic">Or send it back.</span><br />
                            <span className="font-heading font-black uppercase text-[#0F2540]">Ten minutes.<br /><span className="text-[#0F2540]/40">Flat.</span></span>
                        </h2>
                        <p className="mt-6 max-w-lg text-base leading-relaxed text-[#0F2540]/80">
                            Trialrun is a hyper-local marketplace for local fashion retail. Order from a Vadodara shop,
                            the agent waits at your door for ten minutes while you try. Keep what fits — return the rest, hold released.
                        </p>
                    </div>

                    {/* 3D-ish feature grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 [perspective:1000px]" data-testid="feature-grid">
                        {FEATURES.map((f, i) => (
                            <div
                                key={i}
                                className={`group relative border-2 border-[#0F2540] ${f.bg} ${f.text} ${f.shadow} p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-[12px_12px_0_0_#0F2540] [transform-style:preserve-3d] hover:[transform:rotateX(4deg)_rotateY(-4deg)]`}
                            >
                                <f.icon className="w-8 h-8 mb-4" />
                                <div className="font-heading font-black uppercase tracking-tight text-2xl">{f.title}</div>
                                <div className="mt-2 text-sm opacity-90 leading-relaxed">{f.desc}</div>
                                <div className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-white border-2 border-[#0F2540] font-mono text-xs flex items-center justify-center text-[#0F2540]">
                                    0{i + 1}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Stat strip */}
                    <div className="grid grid-cols-2 border-2 border-[#0F2540] bg-white shadow-[8px_8px_0_0_#FFD84D]">
                        <div className="p-5 border-r-2 border-[#0F2540]">
                            <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#0F2540]/60">Try window</div>
                            <div className="font-heading font-black text-4xl mt-1">10<span className="text-[#FF7A00]">:</span>00</div>
                        </div>
                        <div className="p-5">
                            <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#0F2540]/60">Doorstep policy</div>
                            <div className="font-heading font-black text-4xl mt-1 uppercase tracking-tight">Instant<span className="text-[#FF7A00]"> Return</span></div>
                        </div>
                    </div>
                </div>

                {/* RIGHT: auth panel */}
                <div className="md:col-span-5">
                    <div className="relative bg-white border-2 border-[#0F2540] shadow-[10px_10px_0_0_#FF7A00] p-8 md:p-10">
                        {/* Corner sticker */}
                        <div className="absolute -top-4 -right-4 bg-[#FFD84D] border-2 border-[#0F2540] px-3 py-1 font-heading font-black uppercase text-[10px] tracking-widest shadow-[3px_3px_0_0_#0F2540] rotate-[-3deg]">
                            Sign in
                        </div>

                        <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-[#0F2540]/60">Passwordless · OTP</div>
                        <h3 className="mt-3 font-heading font-black text-4xl leading-tight uppercase">Step in</h3>
                        <div className="mt-2 h-1 w-16 bg-[#FF7A00]" />

                        {step === 1 && (
                            <div className="mt-8 space-y-3" data-testid="role-picker">
                                {ROLES.map((r) => (
                                    <button
                                        key={r.key}
                                        data-testid={`role-pick-${r.key}`}
                                        onClick={() => pickDemo(r.key)}
                                        className={`group w-full ${r.bg} ${r.text} border-2 border-[#0F2540] px-5 py-4 flex items-center gap-4 text-left transition-all duration-300 shadow-[4px_4px_0_0_#0F2540] hover:shadow-[8px_8px_0_0_#0F2540] hover:-translate-y-0.5 ${r.tilt}`}
                                    >
                                        <div className="w-10 h-10 flex items-center justify-center bg-white/20 border border-current shrink-0">
                                            <r.icon className="w-5 h-5" />
                                        </div>
                                        <div className="flex-1">
                                            <div className="font-heading font-black uppercase tracking-[0.12em] text-sm">{r.label}</div>
                                            <div className="opacity-80 text-xs mt-0.5">{r.hint}</div>
                                        </div>
                                        <ArrowRight className="w-5 h-5 opacity-70 group-hover:translate-x-1 transition-transform" />
                                    </button>
                                ))}
                                <div className="pt-4 text-[11px] text-[#0F2540]/60 font-mono">
                                    Demo emails auto-fill on select. OTP appears on-screen in dev.
                                </div>
                            </div>
                        )}

                        {step === 2 && (
                            <div className="mt-8">
                                <div className="inline-block bg-[#0F2540] text-white px-3 py-1 font-mono text-[10px] uppercase tracking-[0.28em]">Role · {role}</div>
                                <label className="block mt-6 text-xs uppercase tracking-[0.25em] text-[#0F2540]/70 font-heading font-bold">Email</label>
                                <input
                                    data-testid="login-email-input"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="mt-2 w-full border-b-2 border-[#0F2540] bg-transparent py-4 text-2xl font-mono focus:outline-none focus:border-[#FF7A00]"
                                    placeholder="you@trialrun.dev"
                                    autoFocus
                                />
                                <div className="flex items-center gap-6 mt-8">
                                    <button
                                        data-testid="login-back-btn"
                                        onClick={() => setStep(1)}
                                        className="text-xs uppercase tracking-[0.25em] opacity-60 font-heading font-bold"
                                    >
                                        ← Back
                                    </button>
                                    <button
                                        data-testid="login-request-otp-btn"
                                        disabled={!email || busy}
                                        onClick={requestOtp}
                                        className="ml-auto bg-[#FF7A00] text-white px-8 py-4 font-heading font-black uppercase tracking-[0.2em] text-xs border-2 border-[#0F2540] shadow-[4px_4px_0_0_#0F2540] hover:shadow-[6px_6px_0_0_#0F2540] hover:-translate-y-0.5 transition-all disabled:opacity-50"
                                    >
                                        {busy ? "Sending…" : "Send OTP →"}
                                    </button>
                                </div>
                            </div>
                        )}

                        {step === 3 && (
                            <div className="mt-8">
                                <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-[#0F2540]/60">
                                    OTP sent to {email}
                                </div>
                                {devOtp && (
                                    <div className="mt-4 bg-[#FFD84D] border-2 border-[#0F2540] p-3 font-mono text-sm shadow-[3px_3px_0_0_#0F2540]" data-testid="dev-otp-banner">
                                        <span className="text-[#0F2540]/70">DEV OTP:</span> <b>{devOtp}</b>
                                    </div>
                                )}
                                <label className="block mt-6 text-xs uppercase tracking-[0.25em] text-[#0F2540]/70 font-heading font-bold">6-digit code</label>
                                <input
                                    data-testid="login-otp-input"
                                    value={otp}
                                    onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
                                    className="mt-2 w-full border-b-2 border-[#0F2540] bg-transparent py-4 text-3xl font-mono tracking-[0.5em] focus:outline-none focus:border-[#FF7A00]"
                                    placeholder="000000"
                                    autoFocus
                                />
                                <div className="flex items-center gap-6 mt-8">
                                    <button onClick={() => setStep(2)} className="text-xs uppercase tracking-[0.25em] opacity-60 font-heading font-bold">← Change email</button>
                                    <button
                                        data-testid="login-verify-btn"
                                        disabled={otp.length !== 6 || busy}
                                        onClick={verify}
                                        className="ml-auto bg-[#0F2540] text-white px-8 py-4 font-heading font-black uppercase tracking-[0.2em] text-xs border-2 border-[#0F2540] shadow-[4px_4px_0_0_#FF7A00] hover:shadow-[6px_6px_0_0_#FF7A00] hover:-translate-y-0.5 transition-all disabled:opacity-50"
                                    >
                                        {busy ? "Verifying…" : "Enter →"}
                                    </button>
                                </div>
                                <div className="mt-6 text-xs text-[#0F2540]/60">
                                    Didn't receive? <button className="editorial-link" onClick={requestOtp}>Re-send</button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Tag chip below panel */}
                    <div className="mt-6 flex items-center gap-3 flex-wrap">
                        <span className="bg-white border-2 border-[#0F2540] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.25em] shadow-[3px_3px_0_0_#FF7A00]">Stripe escrow</span>
                        <span className="bg-white border-2 border-[#0F2540] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.25em] shadow-[3px_3px_0_0_#FFD84D]">OTP secured</span>
                        <span className="bg-white border-2 border-[#0F2540] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.25em] shadow-[3px_3px_0_0_#0F2540]">SOS live</span>
                    </div>
                </div>
            </div>

            <footer className="relative z-10 border-t-2 border-[#0F2540] mt-12 px-6 md:px-12 py-6 bg-white">
                <div className="flex items-center justify-between text-xs text-[#0F2540]/70 font-mono uppercase tracking-widest gap-4 flex-wrap">
                    <span>Trialrun · The fitting room at your door.</span>
                    <span>Vadodara → India · MVP</span>
                </div>
                <div className="mt-4 flex justify-center" data-testid="founders-strip">
                    <div className="inline-flex items-stretch border-2 border-[#0F2540] shadow-[6px_6px_0_0_#FF7A00] divide-x-2 divide-[#0F2540] bg-[#F5F1EA]">
                        <div className="px-5 py-3 text-center">
                            <div className="font-mono text-[9px] uppercase tracking-[0.3em] text-[#0F2540]/60">Founder</div>
                            <div className="mt-1 font-heading font-black uppercase tracking-tight text-sm md:text-base">Patel Jeel</div>
                        </div>
                        <div className="px-5 py-3 text-center bg-white">
                            <div className="font-mono text-[9px] uppercase tracking-[0.3em] text-[#0F2540]/60">Co-founder</div>
                            <div className="mt-1 font-heading font-black uppercase tracking-tight text-sm md:text-base">Shah Shravan</div>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    );
}
