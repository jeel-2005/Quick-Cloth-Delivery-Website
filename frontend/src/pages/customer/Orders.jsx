import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "@/lib/api";
import RoleLayout from "@/components/RoleLayout";

const TABS = [
    { key: "discover", to: "/customer",         label: "Discover" },
    { key: "orders",   to: "/customer/orders",  label: "My Orders" },
];

const stateLabel = {
    pending_payment: "Awaiting payment",
    paid: "Paid — waiting shop",
    accepted: "Shop accepted",
    packed: "Ready for pickup",
    assigned: "Agent assigned",
    en_route: "Agent en-route",
    arrived: "Agent at door",
    try_on: "Try-on in progress",
    overtime: "Overtime accruing",
    kept: "Kept",
    returned: "Returned",
    cancelled: "Cancelled",
};

export default function CustomerOrders() {
    const [orders, setOrders] = useState([]);

    useEffect(() => {
        api.get("/orders").then((r) => setOrders(r.data));
    }, []);

    return (
        <RoleLayout role="customer" tabs={TABS}>
            <section className="px-6 md:px-12 py-10">
                <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-stone">Your ledger</div>
                <h1 className="mt-3 font-serif text-4xl md:text-6xl leading-tight">Orders</h1>

                <div className="mt-10 divide-y divide-black/10 border-t border-b border-black/10" data-testid="customer-orders-list">
                    {orders.length === 0 && <div className="py-10 font-mono text-stone">No orders yet. Send something to your door.</div>}
                    {orders.map((o) => {
                        const first = o.items?.[0];
                        return (
                            <Link
                                to={`/customer/order/${o.id}`}
                                key={o.id}
                                data-testid={`order-row-${o.id}`}
                                className="py-6 grid grid-cols-12 gap-6 items-center hover:pl-2 transition-all"
                            >
                                <img src={first?.image_url} alt="" className="col-span-2 aspect-square object-cover w-24" />
                                <div className="col-span-4">
                                    <div className="font-serif text-xl">{first?.name}</div>
                                    <div className="text-xs text-stone uppercase tracking-widest mt-1 font-heading">Size {first?.size}</div>
                                </div>
                                <div className="col-span-3 font-mono text-xs uppercase tracking-widest text-stone">
                                    {stateLabel[o.state] || o.state}
                                </div>
                                <div className="col-span-3 text-right">
                                    <div className="font-mono text-lg">₹{Math.round(o.total_hold)}</div>
                                    <div className="text-[11px] text-stone">{new Date(o.created_at).toLocaleString()}</div>
                                </div>
                            </Link>
                        );
                    })}
                </div>
            </section>
        </RoleLayout>
    );
}
