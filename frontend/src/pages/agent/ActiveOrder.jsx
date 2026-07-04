import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "@/lib/api";
import RoleLayout from "@/components/RoleLayout";
import Timer from "@/components/Timer";
import FakeMap from "@/components/FakeMap";
import SosButton from "@/components/SosButton";
import { useWebSocket } from "@/lib/ws";
import { toast } from "sonner";
import { QrCode, MapPin, Package } from "lucide-react";

const TABS = [
    { key: "board",  to: "/agent",          label: "Order Board" },
    { key: "active", to: "/agent/active",   label: "Active Run" },
];

export default function AgentActive() {
    const [order, setOrder] = useState(null);
    const [timer, setTimer] = useState(null);
    const nav = useNavigate();

    const load = () => api.get("/orders").then((r) => {
        const active = r.data.find((o) => ["en_route", "arrived", "try_on", "overtime"].includes(o.state));
        setOrder(active || null);
    });

    useEffect(() => { load(); const t = setInterval(load, 4000); return () => clearInterval(t); }, []);

    useWebSocket(order ? `order:${order.id}` : null, (msg) => {
        if (msg?.type) load();
    });

    useEffect(() => {
        if (!order || !["try_on", "overtime"].includes(order.state)) return;
        const t = setInterval(async () => {
            try {
                const r = await api.get(`/orders/${order.id}/timer`);
                setTimer(r.data);
            } catch {}
        }, 3000);
        return () => clearInterval(t);
    }, [order?.id, order?.state]);

    const doArrived = async () => {
        await api.post(`/orders/${order.id}/arrived`);
        toast.success("At doorstep. Scan QR to start timer.");
        load();
    };
    const scanQr = async () => {
        // We mock the QR scan
        await api.post(`/orders/${order.id}/start-tryon`);
        toast.success("Timer started. 10:00.");
        load();
    };

    return (
        <RoleLayout role="agent" tabs={TABS} right={<SosButton orderId={order?.id} />}>
            {!order && (
                <div className="px-6 md:px-10 py-16">
                    <h1 className="font-heading uppercase text-3xl md:text-5xl">No active run</h1>
                    <p className="text-white/60 mt-2">Head to the order board.</p>
                    <button onClick={() => nav("/agent")} className="mt-6 bg-white text-ink px-6 py-3 font-heading uppercase tracking-widest text-xs">Go to board →</button>
                </div>
            )}
            {order && (
                <div className="grid md:grid-cols-12">
                    {/* MAP */}
                    <div className="md:col-span-8 border-r border-white/10">
                        <FakeMap tone="dark" height={520} label="YOU" running={order.state === "en_route"} />
                    </div>
                    {/* Controls */}
                    <div className="md:col-span-4 p-6 md:p-8 space-y-6">
                        <div>
                            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-white/60">Run #{order.id.slice(0, 6)}</div>
                            <div className="mt-3 font-heading uppercase text-2xl">{order.state.replace("_", " ")}</div>
                            <div className="mt-2 text-xs text-white/70"><MapPin className="inline w-3 h-3 mr-1" /> {order.delivery_address}</div>
                        </div>

                        {order.state === "en_route" && (
                            <button data-testid="agent-arrived-btn" onClick={doArrived} className="w-full py-6 bg-white text-ink font-heading uppercase tracking-[0.25em] text-lg hover:bg-white/90">
                                I'M AT THE DOOR
                            </button>
                        )}

                        {order.state === "arrived" && (
                            <button data-testid="agent-scan-qr-btn" onClick={scanQr} className="w-full py-6 bg-neon text-ink font-heading uppercase tracking-[0.25em] text-lg hover:bg-neon/90 flex items-center justify-center gap-3">
                                <QrCode className="w-6 h-6" /> Scan QR — start 10:00
                            </button>
                        )}

                        {["try_on", "overtime"].includes(order.state) && (
                            <div className="border-2 border-white p-5">
                                <Timer endsAt={order.try_on_ends_at} tone="dark" />
                                <div className="mt-4 font-mono text-xs text-white/60 uppercase tracking-widest">Overtime earnings</div>
                                <div className="font-mono text-2xl text-neon mt-1">+₹{(timer?.overtime_fee ?? order.overtime_fee ?? 0).toFixed(0)}</div>
                                <div className="text-[10px] text-white/50 mt-1">100% routes to you.</div>
                            </div>
                        )}

                        {["kept", "returned"].includes(order.state) && (
                            <div className="border border-white/20 p-5" data-testid="agent-final-state">
                                <div className="font-heading uppercase text-lg">Run complete</div>
                                <div className="text-sm text-white/70 mt-2">Customer chose <b>{order.decision}</b>.</div>
                                <div className="mt-3 font-mono">
                                    Base ₹{order.delivery_fee} + Overtime ₹{order.overtime_fee || 0}
                                </div>
                            </div>
                        )}

                        <div className="border border-white/10 p-4">
                            <div className="font-mono text-[10px] uppercase text-white/50 tracking-widest">Manifest</div>
                            <div className="mt-3 space-y-3">
                                {order.items.map((it) => (
                                    <div key={it.product_id} className="flex items-center gap-3">
                                        <img src={it.image_url} alt="" className="w-10 h-12 object-cover" />
                                        <div className="text-sm">
                                            <div>{it.name}</div>
                                            <div className="text-white/60 text-xs">Size {it.size}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </RoleLayout>
    );
}
