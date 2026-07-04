import { useEffect, useState } from "react";
import api from "@/lib/api";
import RoleLayout from "@/components/RoleLayout";
import { toast } from "sonner";
import { Package, CheckSquare, Truck, Timer as TimerIcon, CircleCheck } from "lucide-react";

const TABS = [
    { key: "orders",  to: "/shop",          label: "Fulfilment" },
    { key: "catalog", to: "/shop/catalog",  label: "Catalog" },
];

const COLUMNS = [
    { key: "paid",     title: "New paid",     icon: Package },
    { key: "accepted", title: "Accepted",     icon: CheckSquare },
    { key: "packed",   title: "Packed",       icon: Truck },
    { key: "en_route", title: "Out for try",  icon: Truck },
    { key: "try_on",   title: "Trying on",    icon: TimerIcon },
    { key: "kept",     title: "Sold",         icon: CircleCheck },
    { key: "returned", title: "Returned",     icon: CircleCheck },
];

export default function ShopDashboard() {
    const [orders, setOrders] = useState([]);
    const [store, setStore] = useState(null);

    const load = () => {
        api.get("/shop/my-store").then((r) => setStore(r.data.store));
        api.get("/orders").then((r) => setOrders(r.data));
    };
    useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, []);

    const act = async (id, action) => {
        try {
            await api.post(`/orders/${id}/${action}`);
            toast.success(`${action}ed`);
            load();
        } catch (e) {
            toast.error(e?.response?.data?.detail || "Failed");
        }
    };

    const grouped = COLUMNS.map((c) => ({
        ...c,
        items: orders.filter((o) => o.state === c.key),
    }));

    return (
        <RoleLayout role="shop" tabs={TABS}>
            <section className="px-6 md:px-10 pt-10 pb-6 border-b border-black/10">
                <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-stone">Shop back-office</div>
                <div className="mt-3 flex items-end gap-6 flex-wrap">
                    <h1 className="font-serif text-4xl md:text-5xl leading-none">{store?.name || "…"}</h1>
                    <span className="text-stone">{store?.tagline}</span>
                </div>
            </section>

            <section className="p-6 md:p-8">
                <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-7 gap-4" data-testid="shop-kanban">
                    {grouped.map((col) => (
                        <div key={col.key} className="border border-black/10 bg-white min-h-[400px]">
                            <div className="p-3 border-b border-black/10 flex items-center gap-2">
                                <col.icon className="w-4 h-4 opacity-60" />
                                <div className="font-heading uppercase text-[11px] tracking-[0.2em]">{col.title}</div>
                                <span className="ml-auto font-mono text-xs text-stone">{col.items.length}</span>
                            </div>
                            <div className="p-3 space-y-3">
                                {col.items.length === 0 && <div className="text-xs text-stone">—</div>}
                                {col.items.map((o) => (
                                    <div key={o.id} data-testid={`shop-order-${o.id}`} className="border border-black/10 p-3 bg-paper">
                                        <div className="flex gap-3">
                                            <img src={o.items[0]?.image_url} className="w-12 h-14 object-cover" alt="" />
                                            <div className="flex-1 min-w-0">
                                                <div className="font-serif text-sm truncate">{o.items[0]?.name}</div>
                                                <div className="font-mono text-[10px] text-stone">#{o.id.slice(0, 6)} · ₹{Math.round(o.total_hold)}</div>
                                            </div>
                                        </div>
                                        {o.state === "paid" && (
                                            <button data-testid={`shop-accept-${o.id}`} onClick={() => act(o.id, "accept")} className="mt-3 w-full py-2 bg-ink text-white text-[10px] uppercase tracking-widest font-heading">Accept</button>
                                        )}
                                        {o.state === "accepted" && (
                                            <button data-testid={`shop-pack-${o.id}`} onClick={() => act(o.id, "pack")} className="mt-3 w-full py-2 bg-ink text-white text-[10px] uppercase tracking-widest font-heading">Mark packed</button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </section>
        </RoleLayout>
    );
}
