import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "@/lib/api";
import RoleLayout from "@/components/RoleLayout";
import { toast } from "sonner";
import { QrCode, Truck, MapPin } from "lucide-react";

const TABS = [
    { key: "board",  to: "/agent",          label: "Order Board" },
    { key: "active", to: "/agent/active",   label: "Active Run" },
];

export default function AgentBoard() {
    const [orders, setOrders] = useState([]);
    const nav = useNavigate();

    const load = () => api.get("/orders").then((r) => setOrders(r.data));
    useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, []);

    const available = orders.filter((o) => o.state === "packed" && !o.agent_id);
    const mine = orders.filter((o) => o.agent_id && ["en_route", "arrived", "try_on", "overtime"].includes(o.state));
    const past = orders.filter((o) => o.agent_id && ["kept", "returned"].includes(o.state));

    const claim = async (id) => {
        try {
            await api.post(`/orders/${id}/claim`);
            toast.success("Claimed. Heading to pickup.");
            nav("/agent/active");
        } catch (e) {
            toast.error(e?.response?.data?.detail || "Could not claim");
        }
    };

    return (
        <RoleLayout role="agent" tabs={TABS}>
            <section className="px-6 md:px-10 pt-8">
                <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-white/60">Tactical board</div>
                <h1 className="mt-3 font-heading uppercase text-4xl md:text-5xl leading-none tracking-tight">
                    Two-Way Runs Available
                </h1>
            </section>

            {mine.length > 0 && (
                <section className="px-6 md:px-10 mt-10">
                    <div className="text-neon font-mono text-xs uppercase tracking-widest">◉ You have an active run</div>
                    <div className="mt-3 grid gap-3">
                        {mine.map((o) => (
                            <button key={o.id} onClick={() => nav("/agent/active")} className="text-left w-full border-2 border-neon bg-neon/5 p-5 flex items-center gap-4">
                                <Truck className="w-6 h-6 text-neon" />
                                <div className="flex-1">
                                    <div className="font-heading uppercase text-sm tracking-widest">#{o.id.slice(0, 6)} — {o.state.replace("_", " ")}</div>
                                    <div className="text-white/60 text-xs mt-1">₹{Math.round(o.total_hold)} · {o.delivery_address}</div>
                                </div>
                                <div className="font-mono text-xs uppercase text-neon">Enter →</div>
                            </button>
                        ))}
                    </div>
                </section>
            )}

            <section className="px-6 md:px-10 mt-10">
                <div className="font-mono text-xs uppercase tracking-widest text-white/60">New offers</div>
                <div className="mt-4 grid gap-3" data-testid="agent-offers">
                    {available.length === 0 && <div className="text-white/40 font-mono text-sm">No open two-way runs. Sit tight.</div>}
                    {available.map((o) => {
                        const basePay = 40;
                        const guaranteed = 20;
                        return (
                            <div key={o.id} data-testid={`agent-offer-${o.id}`} className="border border-white/20 p-5 grid md:grid-cols-6 gap-4 items-center">
                                <div className="md:col-span-3">
                                    <div className="font-heading uppercase text-lg tracking-tight">RUN #{o.id.slice(0, 6)}</div>
                                    <div className="text-white/60 text-xs mt-1"><MapPin className="inline w-3 h-3 mr-1" />{o.delivery_address}</div>
                                    <div className="text-white/60 text-xs">Store: {o.store_id.slice(0, 8)}… → Customer</div>
                                </div>
                                <div className="md:col-span-2">
                                    <div className="text-[10px] uppercase text-white/50 tracking-widest">Guaranteed payout</div>
                                    <div className="mt-1 font-mono text-2xl text-neon">₹{basePay + guaranteed}</div>
                                    <div className="text-[10px] text-white/50">Base ₹{basePay} + reverse ₹{guaranteed} + overtime</div>
                                </div>
                                <button
                                    data-testid={`agent-claim-${o.id}`}
                                    onClick={() => claim(o.id)}
                                    className="md:col-span-1 bg-neon text-ink py-4 font-heading uppercase tracking-widest text-xs hover:bg-neon/90"
                                >
                                    Accept
                                </button>
                            </div>
                        );
                    })}
                </div>
            </section>

            {past.length > 0 && (
                <section className="px-6 md:px-10 mt-14 mb-10">
                    <div className="font-mono text-xs uppercase tracking-widest text-white/60">Recent</div>
                    <div className="mt-4 grid gap-2 font-mono text-sm">
                        {past.slice(0, 10).map((o) => (
                            <div key={o.id} className="flex items-center justify-between border-b border-white/10 py-2">
                                <span>#{o.id.slice(0, 6)}</span>
                                <span className="text-white/60">{o.state}</span>
                                <span>₹{Math.round((o.total_hold || 0) + (o.overtime_fee || 0))}</span>
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </RoleLayout>
    );
}
