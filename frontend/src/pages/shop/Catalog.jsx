import { useEffect, useState } from "react";
import api from "@/lib/api";
import RoleLayout from "@/components/RoleLayout";
import { toast } from "sonner";
import { Plus, Trash2, ImagePlus } from "lucide-react";

const TABS = [
    { key: "orders",  to: "/shop",          label: "Fulfilment" },
    { key: "catalog", to: "/shop/catalog",  label: "Catalog" },
];

const SEED_IMAGES = [
    "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85",
    "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85",
    "https://images.unsplash.com/photo-1595777457583-95e059d581b8?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85",
    "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85",
];

export default function ShopCatalog() {
    const [items, setItems] = useState([]);
    const [store, setStore] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState({ name: "", category: "shirts", size: "M", color: "", price: "", image_url: SEED_IMAGES[0], description: "" });
    const [busy, setBusy] = useState(false);

    const load = () => api.get("/shop/my-store").then((r) => { setStore(r.data.store); setItems(r.data.products); });
    useEffect(() => { load(); }, []);

    const submit = async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
            await api.post("/shop/products", { ...form, price: parseFloat(form.price) || 0 });
            toast.success("Added to catalog. AI pipeline applied.");
            setShowForm(false);
            setForm({ ...form, name: "", price: "", color: "" });
            load();
        } catch (e) {
            toast.error(e?.response?.data?.detail || "Failed");
        } finally { setBusy(false); }
    };

    const remove = async (id) => {
        if (!window.confirm("Remove this piece from catalog?")) return;
        await api.delete(`/shop/products/${id}`);
        load();
    };

    return (
        <RoleLayout role="shop" tabs={TABS}>
            <section className="px-6 md:px-10 pt-10 pb-6 border-b border-black/10 flex items-end justify-between gap-6 flex-wrap">
                <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-stone">Editorial catalog</div>
                    <h1 className="mt-3 font-serif text-4xl md:text-5xl leading-none">{store?.name}</h1>
                </div>
                <button
                    data-testid="catalog-new-btn"
                    onClick={() => setShowForm(true)}
                    className="inline-flex items-center gap-2 bg-ink text-white px-5 py-3 font-heading uppercase text-xs tracking-[0.25em]"
                >
                    <Plus className="w-4 h-4" /> New piece
                </button>
            </section>

            <section className="p-6 md:p-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8" data-testid="shop-catalog-grid">
                {items.map((p) => (
                    <div key={p.id} className="border border-black/10 bg-white">
                        <img src={p.image_url} alt={p.name} className="w-full aspect-[4/5] object-cover" />
                        <div className="p-4">
                            <div className="flex items-baseline justify-between">
                                <div className="font-serif text-lg">{p.name}</div>
                                <div className="font-mono text-sm">₹{Math.round(p.admin_override_price ?? p.price)}</div>
                            </div>
                            <div className="text-[10px] uppercase tracking-widest text-stone mt-1 font-heading">{p.category} · Size {p.size} · {p.color}</div>
                            {p.admin_override_price != null && (
                                <div className="mt-2 inline-block bg-panic/10 text-panic px-2 py-0.5 font-mono text-[10px]">
                                    ADMIN OVERRIDE — was ₹{Math.round(p.price)}
                                </div>
                            )}
                            <div className="mt-3 flex justify-between text-xs">
                                <span className={`font-mono ${p.processed ? "text-neon" : "text-stone"}`}>
                                    {p.processed ? "◉ AI PIPELINE APPLIED" : "○ raw upload"}
                                </span>
                                <button data-testid={`catalog-delete-${p.id}`} onClick={() => remove(p.id)} className="text-stone hover:text-panic">
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
            </section>

            {showForm && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
                    <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="bg-paper w-full max-w-lg p-8 border-2 border-ink" data-testid="catalog-new-modal">
                        <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-stone">Add to catalog</div>
                        <h3 className="mt-2 font-serif text-3xl">New piece</h3>
                        <label className="block mt-6 text-xs uppercase tracking-[0.25em] text-stone">Name</label>
                        <input required data-testid="catalog-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full border-b-2 border-ink bg-transparent py-2 font-mono focus:outline-none focus:border-volt" />
                        <div className="grid grid-cols-3 gap-4 mt-4">
                            <div>
                                <label className="text-xs uppercase tracking-widest text-stone">Category</label>
                                <input required data-testid="catalog-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-1 w-full border-b-2 border-ink bg-transparent py-2 font-mono" />
                            </div>
                            <div>
                                <label className="text-xs uppercase tracking-widest text-stone">Size</label>
                                <input required data-testid="catalog-size" value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} className="mt-1 w-full border-b-2 border-ink bg-transparent py-2 font-mono" />
                            </div>
                            <div>
                                <label className="text-xs uppercase tracking-widest text-stone">Colour</label>
                                <input data-testid="catalog-color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="mt-1 w-full border-b-2 border-ink bg-transparent py-2 font-mono" />
                            </div>
                        </div>
                        <label className="block mt-4 text-xs uppercase tracking-widest text-stone">Price (₹)</label>
                        <input required data-testid="catalog-price" type="number" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="mt-1 w-full border-b-2 border-ink bg-transparent py-2 font-mono" />
                        <label className="block mt-4 text-xs uppercase tracking-widest text-stone">Image</label>
                        <div className="mt-2 grid grid-cols-4 gap-2">
                            {SEED_IMAGES.map((u) => (
                                <button type="button" key={u} onClick={() => setForm({ ...form, image_url: u })} className={`aspect-square overflow-hidden border-2 ${form.image_url === u ? "border-ink" : "border-transparent"}`}>
                                    <img src={u} alt="" className="w-full h-full object-cover" />
                                </button>
                            ))}
                        </div>
                        <label className="block mt-4 text-xs uppercase tracking-widest text-stone">Description</label>
                        <textarea data-testid="catalog-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full border-b-2 border-ink bg-transparent py-2 font-mono min-h-[80px]" />
                        <div className="mt-6 flex gap-3">
                            <button type="button" onClick={() => setShowForm(false)} className="flex-1 py-3 border-2 border-ink font-heading uppercase text-xs tracking-widest">Cancel</button>
                            <button data-testid="catalog-submit" disabled={busy} className="flex-1 py-3 bg-ink text-white font-heading uppercase text-xs tracking-widest">
                                {busy ? "Uploading + processing…" : "Publish"}
                            </button>
                        </div>
                        <div className="text-[11px] text-stone mt-3">
                            <ImagePlus className="inline w-3 h-3 mr-1" /> Mock AI: background clean-up + noise reduction applied on publish.
                        </div>
                    </form>
                </div>
            )}
        </RoleLayout>
    );
}
