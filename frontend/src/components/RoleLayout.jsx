import { NavLink, Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { LogOut } from "lucide-react";

const roleTheme = {
    customer: { body: "role-customer", topBg: "bg-paper", text: "text-ink", nav: "font-heading" },
    shop:     { body: "role-shop",     topBg: "bg-white",  text: "text-ink", nav: "font-heading" },
    agent:    { body: "role-agent",    topBg: "bg-ink",    text: "text-white", nav: "font-heading" },
    admin:    { body: "role-admin",    topBg: "bg-ink",    text: "text-white", nav: "font-heading" },
};

export default function RoleLayout({ role, tabs = [], children, right = null }) {
    const { user, signOut } = useAuth();
    const navigate = useNavigate();
    const loc = useLocation();
    const theme = roleTheme[role];

    useEffect(() => {
        document.body.classList.remove("role-customer", "role-shop", "role-agent", "role-admin");
        document.body.classList.add(theme.body);
        return () => document.body.classList.remove(theme.body);
    }, [theme.body]);

    const dark = role === "agent" || role === "admin";

    return (
        <div className={`min-h-screen ${dark ? "bg-ink text-white" : "bg-paper text-ink"}`}>
            <header className={`sticky top-0 z-30 ${theme.topBg} ${dark ? "border-b border-white/10" : "border-b border-black/10"} backdrop-blur`}>
                <div className="px-6 md:px-10 h-16 flex items-center justify-between">
                    <Link to="/" className="flex items-center gap-3">
                        <img src="https://customer-assets.emergentagent.com/job_wear-now-pay/artifacts/srxcd7yn_WhatsApp%20Image%202026-07-04%20at%207.23.52%20PM.jpeg" alt="Trialrun" className={`w-9 h-9 object-contain ${dark ? "invert-0" : ""}`} />
                        <div className="flex items-baseline gap-3">
                            <span className={`font-heading font-black text-xl leading-none tracking-tight`}>
                                Trial<span className="text-[#FF7A00]">run</span>
                            </span>
                            <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[0.3em] opacity-60">
                                {role} · 10-min try-on
                            </span>
                        </div>
                    </Link>
                    <nav className="hidden md:flex items-center gap-8">
                        {tabs.map((t) => (
                            <NavLink
                                key={t.to}
                                to={t.to}
                                data-testid={`nav-${role}-${t.key}`}
                                className={({ isActive }) =>
                                    `${theme.nav} text-xs uppercase tracking-[0.28em] pb-1 transition-colors ${
                                        isActive ? (dark ? "border-b-2 border-white text-white" : "border-b-2 border-ink text-ink") : (dark ? "text-white/60 hover:text-white" : "text-stone hover:text-ink")
                                    }`
                                }
                                end={t.to === `/${role}` || t.exact}
                            >
                                {t.label}
                            </NavLink>
                        ))}
                    </nav>
                    <div className="flex items-center gap-3">
                        {right}
                        <div className={`hidden sm:flex flex-col items-end text-right leading-tight ${dark ? "text-white/80" : "text-ink"}`}>
                            <span className="font-heading text-xs uppercase tracking-widest">{user?.name}</span>
                            <span className="font-mono text-[10px] opacity-60">{user?.email}</span>
                        </div>
                        <button
                            data-testid="logout-btn"
                            onClick={() => { signOut(); navigate("/"); }}
                            className={`p-2 hover:opacity-80 ${dark ? "text-white" : "text-ink"}`}
                            title="Sign out"
                        >
                            <LogOut className="w-4 h-4" />
                        </button>
                    </div>
                </div>
                {/* mobile tabs */}
                <div className="md:hidden flex overflow-x-auto no-scrollbar gap-6 px-6 pb-3">
                    {tabs.map((t) => (
                        <NavLink key={t.to} to={t.to} className={({ isActive }) => `${theme.nav} text-[11px] uppercase tracking-[0.24em] whitespace-nowrap pb-1 ${isActive ? (dark ? "border-b-2 border-white" : "border-b-2 border-ink") : "opacity-60"}`}>
                            {t.label}
                        </NavLink>
                    ))}
                </div>
            </header>
            <main key={loc.pathname} className="min-h-[calc(100vh-64px)]">
                {children}
            </main>
        </div>
    );
}
