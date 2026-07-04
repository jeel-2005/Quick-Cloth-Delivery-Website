import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "@/lib/api";
import RoleLayout from "@/components/RoleLayout";
import { Search } from "lucide-react";

const CUSTOMER_TABS = [
    { key: "discover", to: "/customer",         label: "Discover" },
    { key: "orders",   to: "/customer/orders",  label: "My Orders" },
];

export default function CustomerDiscover() {
    const [q, setQ] = useState("");
    const [cat, setCat] = useState(null);
    const [items, setItems] = useState([]);
    const [stores, setStores] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        Promise.all([
            api.get("/products", { params: { q: q || undefined, category: cat || undefined } }),
            api.get("/stores"),
        ]).then(([p, s]) => { setItems(p.data); setStores(s.data); }).finally(() => setLoading(false));
    }, [q, cat]);

    const cats = Array.from(new Set(items.map((i) => i.category))).sort();

    return (
        <RoleLayout role="customer" tabs={CUSTOMER_TABS}>
            {/* Editorial hero */}
            <section className="px-6 md:px-12 pt-10 pb-6 border-b border-black/10">
                <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-stone">The Fitting Room · Live in Bengaluru</div>
                <h1 className="mt-4 font-serif text-5xl md:text-7xl leading-[0.95] tracking-tight" data-testid="customer-hero-title">
                    What are you<br /><em>trying on</em> tonight?
                </h1>
                <div className="mt-8 flex items-center gap-3 max-w-xl border-b-2 border-ink pb-2">
                    <Search className="w-4 h-4 opacity-60" />
                    <input
                        data-testid="customer-search-input"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Search linen, denim, dresses…"
                        className="w-full bg-transparent focus:outline-none py-2 text-lg font-mono"
                    />
                </div>
            </section>

            {/* Category strip */}
            <div className="px-6 md:px-12 py-6 flex gap-3 overflow-x-auto no-scrollbar border-b border-black/10">
                <button
                    data-testid="cat-filter-all"
                    onClick={() => setCat(null)}
                    className={`shrink-0 px-4 py-2 border-2 border-ink text-xs uppercase tracking-widest font-heading ${!cat ? "bg-ink text-white" : "bg-transparent text-ink"}`}
                >All</button>
                {cats.map((c) => (
                    <button
                        key={c}
                        data-testid={`cat-filter-${c}`}
                        onClick={() => setCat(c === cat ? null : c)}
                        className={`shrink-0 px-4 py-2 border-2 border-ink text-xs uppercase tracking-widest font-heading ${cat === c ? "bg-ink text-white" : "bg-transparent"}`}
                    >
                        {c}
                    </button>
                ))}
            </div>

            {/* Bento grid */}
            <section className="px-6 md:px-12 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10" data-testid="product-grid">
                {loading && <div className="col-span-full font-mono text-stone">Loading…</div>}
                {!loading && items.length === 0 && <div className="col-span-full font-mono text-stone">No pieces matched.</div>}
                {items.map((p, idx) => (
                    <Link
                        key={p.id}
                        to={`/customer/product/${p.id}`}
                        data-testid={`product-card-${p.id}`}
                        className={`group block ${idx % 5 === 0 ? "sm:col-span-2" : ""}`}
                    >
                        <div className="relative overflow-hidden bg-neutral-100">
                            <img src={p.image_url} alt={p.name} className="w-full aspect-[4/5] object-cover group-hover:scale-[1.02] transition-transform duration-500" />
                            <div className="absolute top-3 left-3 bg-ink text-white px-2 py-1 font-mono text-[10px] uppercase tracking-widest">{p.store_name}</div>
                        </div>
                        <div className="mt-4 flex items-baseline justify-between">
                            <div>
                                <div className="font-serif text-xl leading-tight">{p.name}</div>
                                <div className="text-xs text-stone uppercase tracking-widest mt-1 font-heading">{p.category} · Size {p.size}</div>
                            </div>
                            <div className="font-mono text-lg">₹{Math.round(p.admin_override_price ?? p.price)}</div>
                        </div>
                    </Link>
                ))}
            </section>

            {/* Stores strip */}
            <section className="px-6 md:px-12 py-10 border-t border-black/10">
                <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-stone">Neighbourhood shops</div>
                <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-8" data-testid="stores-grid">
                    {stores.map((s) => (
                        <div key={s.id} className="border border-black/10 p-6 flex gap-5 items-center">
                            <img src={s.cover_image} alt={s.name} className="w-24 h-24 object-cover" />
                            <div>
                                <div className="font-serif text-2xl">{s.name}</div>
                                <div className="text-xs text-stone uppercase tracking-widest mt-1 font-heading">{s.city}</div>
                                <div className="text-sm mt-2 text-stone">{s.tagline}</div>
                            </div>
                        </div>
                    ))}
                </div>
            </section>
        </RoleLayout>
    );
}
