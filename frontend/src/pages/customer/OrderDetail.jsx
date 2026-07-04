import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import api from "@/lib/api";
import RoleLayout from "@/components/RoleLayout";
import Timer from "@/components/Timer";
import KeepReturn from "@/components/KeepReturn";
import SosButton from "@/components/SosButton";
import FakeMap from "@/components/FakeMap";
import { useWebSocket } from "@/lib/ws";
import { toast } from "sonner";
import { CheckCircle2, XCircle, Package, MapPin, Timer as TimerIcon } from "lucide-react";

const TABS = [
    { key: "discover", to: "/customer",         label: "Discover" },
    { key: "orders",   to: "/customer/orders",  label: "My Orders" },
];

function StepDot({ label, active, done }) {
    return (
        <div className="flex items-center gap-3">
            <div className={`w-3 h-3 rounded-full border-2 ${done ? "bg-ink border-ink" : active ? "border-ink" : "border-stone/40"}`} />
            <div className={`font-heading uppercase text-[11px] tracking-[0.22em] ${done || active ? "text-ink" : "text-stone/60"}`}>{label}</div>
        </div>
    );
}

const ORDER_FLOW = [
    { key: "paid",     label: "Paid" },
    { key: "accepted", label: "Shop accepted" },
    { key: "packed",   label: "Packed" },
    { key: "en_route", label: "Agent en-route" },
    { key: "arrived",  label: "At door" },
    { key: "try_on",   label: "Try-on live" },
    { key: "kept",     label: "Decided" },
];

export default function CustomerOrderDetail() {
    const { id } = useParams();
    const [order, setOrder] = useState(null);
    const [timer, setTimer] = useState(null);
    const [sp] = useSearchParams();
    const sessionId = sp.get("session_id");
    const cancelled = sp.get("cancelled") === "1";
    const [busy, setBusy] = useState(false);
    const [pollCount, setPollCount] = useState(0);

    const load = () =>
        api.get(`/orders/${id}`).then((r) => setOrder(r.data));

    useEffect(() => { load(); }, [id]);

    // Poll payment status after redirect back from Stripe
    useEffect(() => {
        if (!sessionId) return;
        let attempts = 0;
        const t = setInterval(async () => {
            attempts += 1; setPollCount(attempts);
            try {
                const r = await api.get(`/payments/status/${sessionId}`);
                if (r.data.internal_status === "held") {
                    clearInterval(t);
                    toast.success("Payment held. Waiting on shop.");
                    load();
                } else if (attempts >= 8) {
                    clearInterval(t);
                }
            } catch { clearInterval(t); }
        }, 2000);
        return () => clearInterval(t);
    }, [sessionId]);

    // Poll timer while in try-on
    useEffect(() => {
        if (!order) return;
        if (["try_on", "overtime"].includes(order.state)) {
            const t = setInterval(async () => {
                try {
                    const r = await api.get(`/orders/${id}/timer`);
                    setTimer(r.data);
                    if (r.data.state !== order.state) load();
                } catch {}
            }, 3000);
            return () => clearInterval(t);
        }
    }, [order?.state, id]);

    // WS updates
    useWebSocket(order ? `order:${order.id}` : null, (msg) => {
        if (msg?.type === "state" || msg?.type === "timer_start" || msg?.type === "decision") {
            load();
            if (msg.type === "decision") {
                toast.success(msg.decision === "keep" ? "Kept. Card captured." : "Returned. Hold released.");
            }
            if (msg.type === "timer_start") {
                toast.success("Timer started. You have 10 minutes.");
            }
        }
    });

    const decide = async (decision) => {
        setBusy(true);
        try {
            const r = await api.post(`/orders/${id}/decide`, { decision });
            toast.success(`${decision === "keep" ? "Kept" : "Returned"}. Overtime ₹${r.data.overtime_fee}.`);
            load();
        } catch (e) {
            toast.error(e?.response?.data?.detail || "Could not submit decision");
        } finally { setBusy(false); }
    };

    if (!order) return <RoleLayout role="customer" tabs={TABS}><div className="p-10 font-mono text-stone">Loading…</div></RoleLayout>;

    const currentStepIdx = ORDER_FLOW.findIndex((s) => order.state === s.key || (s.key === "kept" && ["kept", "returned"].includes(order.state)));
    const inTryOn = ["try_on", "overtime"].includes(order.state);
    const decided = ["kept", "returned"].includes(order.state);

    return (
        <RoleLayout role="customer" tabs={TABS} right={inTryOn ? <SosButton orderId={order.id} /> : null}>
            <div className="grid md:grid-cols-12 gap-0">
                {/* LEFT column: order summary */}
                <div className="md:col-span-5 border-r border-black/10 px-6 md:px-10 py-8">
                    <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-stone">Order #{order.id.slice(0, 8)}</div>
                    <h1 className="mt-3 font-serif text-3xl md:text-4xl leading-tight">
                        {inTryOn ? "The room is open." : decided ? (order.decision === "keep" ? "Kept." : "Returned.") : "On its way."}
                    </h1>
                    <div className="mt-8 space-y-6" data-testid="order-items">
                        {order.items.map((it) => (
                            <div key={it.product_id} className="flex gap-4">
                                <img src={it.image_url} alt="" className="w-24 h-28 object-cover" />
                                <div>
                                    <div className="font-serif text-lg">{it.name}</div>
                                    <div className="text-xs text-stone uppercase tracking-widest mt-1 font-heading">Size {it.size}</div>
                                    <div className="font-mono text-sm mt-2">₹{Math.round(it.price)}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="mt-10 space-y-2 border-t border-black/10 pt-6 font-mono text-sm">
                        <div className="flex justify-between"><span className="text-stone">Subtotal</span><span>₹{Math.round(order.subtotal)}</span></div>
                        <div className="flex justify-between"><span className="text-stone">Delivery</span><span>₹{Math.round(order.delivery_fee)}</span></div>
                        {order.overtime_fee > 0 && (
                            <div className="flex justify-between text-panic"><span>Overtime fee</span><span>₹{Math.round(order.overtime_fee)}</span></div>
                        )}
                        <div className="flex justify-between border-t border-black/10 pt-3">
                            <span className="uppercase tracking-widest">Total {decided ? (order.decision === "keep" ? "captured" : "released") : "held"}</span>
                            <span className="font-bold">₹{Math.round(order.total_hold + (order.overtime_fee || 0))}</span>
                        </div>
                    </div>
                    <div className="mt-8 text-xs text-stone">
                        <MapPin className="inline w-3 h-3 mr-1" /> {order.delivery_address}
                    </div>
                </div>

                {/* RIGHT column: live progress */}
                <div className="md:col-span-7 px-6 md:px-12 py-8">
                    {cancelled && (
                        <div className="mb-6 border border-panic p-4 text-sm text-panic font-mono">Payment cancelled. You can retry from the order.</div>
                    )}
                    {sessionId && order.state === "pending_payment" && (
                        <div className="mb-6 border border-ink p-4 text-sm font-mono">Confirming payment with Stripe… (attempt {pollCount})</div>
                    )}

                    {/* Timeline */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {ORDER_FLOW.map((s, idx) => (
                            <StepDot key={s.key} label={s.label} active={idx === currentStepIdx} done={idx < currentStepIdx || decided} />
                        ))}
                    </div>

                    {/* En-route map */}
                    {["accepted", "packed", "en_route", "arrived"].includes(order.state) && (
                        <div className="mt-10 border border-black/10">
                            <div className="p-4 border-b border-black/10 flex items-center justify-between">
                                <div className="font-heading uppercase text-xs tracking-[0.25em]">
                                    {order.state === "en_route" ? "Agent en-route" : order.state === "arrived" ? "Agent at your door" : "Preparing"}
                                </div>
                                <div className="font-mono text-xs text-stone">MOCK GPS</div>
                            </div>
                            <FakeMap tone="light" height={340} running={order.state !== "arrived"} label="AGT" />
                        </div>
                    )}

                    {/* Try-on live dashboard */}
                    {inTryOn && (
                        <div className="mt-10">
                            <div className="border-2 border-ink p-8">
                                <div className="flex items-start justify-between gap-8 flex-wrap">
                                    <Timer endsAt={order.try_on_ends_at} tone="light" />
                                    <div className="max-w-xs">
                                        <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-stone">Overtime</div>
                                        <div className="mt-2 font-mono text-2xl">
                                            +₹{(timer?.overtime_fee ?? order.overtime_fee ?? 0).toFixed(0)}
                                        </div>
                                        <div className="text-xs text-stone mt-2">₹10 / minute over 10:00. Routes to the delivery agent.</div>
                                    </div>
                                </div>
                            </div>
                            <div className="mt-6">
                                <KeepReturn disabled={busy} onDecide={decide} overtimeFee={timer?.overtime_fee ?? order.overtime_fee ?? 0} />
                            </div>
                        </div>
                    )}

                    {/* Decided */}
                    {decided && (
                        <div className="mt-10 border-2 border-ink p-8" data-testid="decision-outcome">
                            {order.decision === "keep" ? (
                                <div className="flex items-center gap-4">
                                    <CheckCircle2 className="w-8 h-8 text-ink" />
                                    <div>
                                        <div className="font-serif text-3xl">You kept it.</div>
                                        <div className="text-stone text-sm mt-1">Card captured. Shop gets paid. Enjoy.</div>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-center gap-4">
                                    <XCircle className="w-8 h-8 text-ink" />
                                    <div>
                                        <div className="font-serif text-3xl">Sent back.</div>
                                        <div className="text-stone text-sm mt-1">Hold released. No charge on your card.</div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Awaiting shop */}
                    {order.state === "paid" && (
                        <div className="mt-10 border border-black/10 p-8 flex items-center gap-4">
                            <Package className="w-6 h-6" />
                            <div>
                                <div className="font-serif text-2xl">Shop packing your fit.</div>
                                <div className="text-stone text-sm mt-1">Once packed, a two-way agent will be dispatched.</div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </RoleLayout>
    );
}
