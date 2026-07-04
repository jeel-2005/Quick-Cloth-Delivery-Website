import { useEffect, useMemo, useState } from "react";
import api from "@/lib/api";
import RoleLayout from "@/components/RoleLayout";
import { useWebSocket } from "@/lib/ws";
import { toast } from "sonner";
import { AlertOctagon, Radio, Users, Package as PkgIcon, Store as StoreIcon, ShieldAlert } from "lucide-react";

const TABS = [
    { key: "sos",     to: "/admin",          label: "SOS Center" },
    { key: "orders",  to: "/admin/orders",   label: "Orders" },
    { key: "users",   to: "/admin/users",    label: "Users" },
    { key: "escrow",  to: "/admin/escrow",   label: "Escrow Ledger" },
    { key: "catalog", to: "/admin/catalog",  label: "Catalog" },
];

function StatCell({ label, value, testid }) {
    return (
        <div className="border border-white/10 p-4">
            <div className="font-mono text-[10px] uppercase text-white/50 tracking-widest">{label}</div>
            <div className="mt-2 font-mono text-3xl" data-testid={testid}>{value}</div>
        </div>
    );
}

export default function AdminSos() {
    const [alerts, setAlerts] = useState([]);
    const [stats, setStats] = useState({});
    const [flash, setFlash] = useState(false);

    const load = () => {
        api.get("/sos").then((r) => setAlerts(r.data));
        api.get("/admin/stats").then((r) => setStats(r.data));
    };
    useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, []);

    useWebSocket("admin:sos", (msg) => {
        if (msg?.type === "sos_new") {
            setFlash(true);
            setTimeout(() => setFlash(false), 3000);
            toast.error(`⚠ SOS from ${msg.name} (${msg.role})`);
            load();
        }
        if (msg?.type === "sos_resolved") load();
    });

    const resolve = async (id) => {
        await api.post(`/sos/${id}/resolve`);
        toast.success("SOS resolved.");
        load();
    };

    const active = alerts.filter((a) => a.status === "active");
    const past = alerts.filter((a) => a.status !== "active");

    return (
        <RoleLayout role="admin" tabs={TABS}>
            <div className={flash ? "sos-flash" : ""}>
                <section className="px-6 md:px-10 pt-8 pb-4 border-b border-white/10">
                    <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-white/50">Command · SOS</div>
                    <h1 className="mt-3 font-heading uppercase text-4xl md:text-5xl tracking-tight">Live safety feed</h1>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mt-8">
                        <StatCell label="Users"      value={stats.users || 0}       testid="stat-users" />
                        <StatCell label="Stores"     value={stats.stores || 0}      testid="stat-stores" />
                        <StatCell label="Products"   value={stats.products || 0}    testid="stat-products" />
                        <StatCell label="Orders"     value={stats.orders || 0}      testid="stat-orders" />
                        <StatCell label="Active SOS" value={stats.active_sos || 0}  testid="stat-sos" />
                    </div>
                </section>

                <section className="px-6 md:px-10 py-10">
                    <div className="flex items-center gap-3">
                        <ShieldAlert className="w-5 h-5 text-panic" />
                        <div className="font-heading uppercase text-lg tracking-widest">Active alerts</div>
                        {active.length > 0 && <span className="ml-auto font-mono text-xs text-panic">{active.length} ACTIVE</span>}
                    </div>
                    <div className="mt-4 grid gap-3" data-testid="admin-sos-list">
                        {active.length === 0 && <div className="text-white/40 font-mono text-sm">◯ No active alerts.</div>}
                        {active.map((a) => (
                            <div key={a.id} data-testid={`sos-card-${a.id}`} className="border-2 border-panic bg-panic/10 p-5 grid md:grid-cols-6 gap-4 items-center">
                                <div className="md:col-span-3">
                                    <div className="font-heading uppercase text-xl tracking-tight text-panic">⚠ {a.name} — {a.role}</div>
                                    <div className="text-white/80 text-sm mt-1">{a.message || "Panic button triggered."}</div>
                                </div>
                                <div className="md:col-span-2 font-mono text-xs">
                                    <div>{new Date(a.created_at).toLocaleTimeString()}</div>
                                    <div className="text-white/60">{a.lat.toFixed(5)}, {a.lng.toFixed(5)}</div>
                                    {a.order_id && <div className="text-white/60">Order #{a.order_id.slice(0, 6)}</div>}
                                </div>
                                <button
                                    data-testid={`sos-resolve-${a.id}`}
                                    onClick={() => resolve(a.id)}
                                    className="md:col-span-1 py-3 bg-white text-ink font-heading uppercase tracking-widest text-xs"
                                >
                                    Resolve
                                </button>
                            </div>
                        ))}
                    </div>

                    <div className="mt-14 font-mono text-xs uppercase tracking-widest text-white/50">History</div>
                    <div className="mt-3 divide-y divide-white/10 border border-white/10 font-mono text-xs">
                        {past.length === 0 && <div className="p-4 text-white/40">No prior alerts.</div>}
                        {past.map((a) => (
                            <div key={a.id} className="grid grid-cols-12 p-3 gap-2">
                                <div className="col-span-3">{new Date(a.created_at).toLocaleString()}</div>
                                <div className="col-span-2">{a.role}</div>
                                <div className="col-span-3">{a.name}</div>
                                <div className="col-span-2">{a.status}</div>
                                <div className="col-span-2 text-white/60">{a.lat.toFixed(3)},{a.lng.toFixed(3)}</div>
                            </div>
                        ))}
                    </div>
                </section>
            </div>
        </RoleLayout>
    );
}
