import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "@/lib/api";
import RoleLayout from "@/components/RoleLayout";
import { toast } from "sonner";

const TABS = [
    { key: "discover", to: "/customer",         label: "Discover" },
    { key: "orders",   to: "/customer/orders",  label: "My Orders" },
];

export default function CustomerProductDetail() {
    const { id } = useParams();
    const [p, setP] = useState(null);
    const [addr, setAddr] = useState("HSR Layout, Bengaluru 560102");
    const [busy, setBusy] = useState(false);
    const nav = useNavigate();

    useEffect(() => {
        api.get(`/products/${id}`).then((r) => setP(r.data));
    }, [id]);

    const placeOrder = async () => {
        setBusy(true);
        try {
            const order = await api.post("/orders/create", {
                items: [{ product_id: id, quantity: 1 }],
                delivery_address: addr,
                delivery_lat: 12.9082,
                delivery_lng: 77.6476,
            }).then((r) => r.data);

            const origin = window.location.origin;
            const hold = await api.post("/payments/create-hold", {
                order_id: order.id,
                origin_url: origin,
            }).then((r) => r.data);
            // redirect to Stripe
            window.location.href = hold.url;
        } catch (e) {
            toast.error(e?.response?.data?.detail || "Could not start checkout");
            setBusy(false);
        }
    };

    if (!p) return <RoleLayout role="customer" tabs={TABS}><div className="p-10 font-mono text-stone">Loading…</div></RoleLayout>;

    const price = Math.round(p.admin_override_price ?? p.price);

    return (
        <RoleLayout role="customer" tabs={TABS}>
            <div className="grid md:grid-cols-2">
                <div className="bg-neutral-100">
                    <img src={p.image_url} alt={p.name} className="w-full aspect-[4/5] object-cover" data-testid="product-hero" />
                </div>
                <div className="px-6 md:px-12 py-10 flex flex-col">
                    <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-stone">{p.store_name}</div>
                    <h1 className="mt-3 font-serif text-4xl md:text-5xl leading-tight" data-testid="product-name">{p.name}</h1>
                    <div className="mt-6 flex items-baseline gap-8">
                        <div className="font-mono text-3xl">₹{price}</div>
                        <div className="text-xs uppercase tracking-widest text-stone font-heading">Size {p.size} · {p.color}</div>
                    </div>
                    <p className="mt-6 text-stone leading-relaxed max-w-md">{p.description}</p>

                    <div className="mt-10 border-t border-b border-black/10 py-6 space-y-3">
                        <div className="flex justify-between font-mono text-sm"><span className="text-stone">Subtotal</span><span>₹{price}</span></div>
                        <div className="flex justify-between font-mono text-sm"><span className="text-stone">Delivery (two-way)</span><span>₹40</span></div>
                        <div className="flex justify-between font-mono text-sm border-t border-black/10 pt-3">
                            <span className="uppercase tracking-widest">Pre-auth hold</span>
                            <span className="font-bold">₹{price + 40}</span>
                        </div>
                        <div className="text-[11px] text-stone leading-relaxed pt-1">
                            Your card is <em>held</em>, not charged. Released instantly on Return; captured on Keep.
                        </div>
                    </div>

                    <label className="block mt-8 text-xs uppercase tracking-[0.25em] text-stone">Delivery Address</label>
                    <input
                        data-testid="delivery-address-input"
                        value={addr}
                        onChange={(e) => setAddr(e.target.value)}
                        className="mt-2 w-full border-b-2 border-ink bg-transparent py-3 font-mono focus:outline-none focus:border-volt"
                    />

                    <button
                        data-testid="place-order-btn"
                        disabled={busy}
                        onClick={placeOrder}
                        className="mt-10 bg-ink text-white py-5 font-heading uppercase tracking-[0.25em] text-sm hover:bg-neutral-900 disabled:opacity-50"
                    >
                        {busy ? "Redirecting to Stripe…" : `Place order — hold ₹${price + 40}`}
                    </button>
                </div>
            </div>
        </RoleLayout>
    );
}
