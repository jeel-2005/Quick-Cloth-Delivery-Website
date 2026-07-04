import { useEffect, useState } from "react";
import api from "@/lib/api";
import RoleLayout from "@/components/RoleLayout";
import { toast } from "sonner";

const TABS = [
    { key: "sos",     to: "/admin",          label: "SOS Center" },
    { key: "orders",  to: "/admin/orders",   label: "Orders" },
    { key: "users",   to: "/admin/users",    label: "Users" },
    { key: "escrow",  to: "/admin/escrow",   label: "Escrow Ledger" },
    { key: "catalog", to: "/admin/catalog",  label: "Catalog" },
];

export function AdminUsers() {
    const [users, setUsers] = useState([]);
    const load = () => api.get("/admin/users").then((r) => setUsers(r.data));
    useEffect(() => { load(); }, []);
    const ban = async (id, banned) => { await api.post(`/admin/users/${id}/${banned ? "unban" : "ban"}`); load(); };
    const del = async (id) => { if (window.confirm("Delete user permanently?")) { await api.delete(`/admin/users/${id}`); load(); } };
    return (
        <RoleLayout role="admin" tabs={TABS}>
            <section className="px-6 md:px-10 py-10">
                <h1 className="font-heading uppercase text-4xl">Users</h1>
                <div className="mt-6 border border-white/10 font-mono text-sm" data-testid="admin-users-table">
                    <div className="grid grid-cols-12 p-3 border-b border-white/10 text-[10px] uppercase tracking-widest text-white/50">
                        <div className="col-span-4">Email</div><div className="col-span-3">Name</div><div className="col-span-2">Role</div><div className="col-span-1">Status</div><div className="col-span-2 text-right">Actions</div>
                    </div>
                    {users.map((u) => (
                        <div key={u.id} className="grid grid-cols-12 p-3 border-b border-white/10 items-center">
                            <div className="col-span-4">{u.email}</div>
                            <div className="col-span-3">{u.name}</div>
                            <div className="col-span-2 uppercase text-[10px] tracking-widest text-white/60">{u.role}</div>
                            <div className={`col-span-1 ${u.banned ? "text-panic" : "text-neon"}`}>{u.banned ? "banned" : "active"}</div>
                            <div className="col-span-2 flex gap-2 justify-end">
                                <button onClick={() => ban(u.id, u.banned)} className="text-[10px] uppercase tracking-widest border border-white/40 px-2 py-1">{u.banned ? "Unban" : "Ban"}</button>
                                <button onClick={() => del(u.id)} className="text-[10px] uppercase tracking-widest border border-panic text-panic px-2 py-1">Delete</button>
                            </div>
                        </div>
                    ))}
                </div>
            </section>
        </RoleLayout>
    );
}

export function AdminOrders() {
    const [orders, setOrders] = useState([]);
    useEffect(() => { api.get("/admin/orders").then((r) => setOrders(r.data)); }, []);
    return (
        <RoleLayout role="admin" tabs={TABS}>
            <section className="px-6 md:px-10 py-10">
                <h1 className="font-heading uppercase text-4xl">Orders</h1>
                <div className="mt-6 border border-white/10 font-mono text-sm" data-testid="admin-orders-table">
                    <div className="grid grid-cols-12 p-3 border-b border-white/10 text-[10px] uppercase tracking-widest text-white/50">
                        <div className="col-span-2">#ID</div><div className="col-span-3">State</div><div className="col-span-2">Amount</div><div className="col-span-2">Overtime</div><div className="col-span-3">Created</div>
                    </div>
                    {orders.map((o) => (
                        <div key={o.id} className="grid grid-cols-12 p-3 border-b border-white/10">
                            <div className="col-span-2">#{o.id.slice(0, 6)}</div>
                            <div className="col-span-3">{o.state}</div>
                            <div className="col-span-2">₹{Math.round(o.total_hold)}</div>
                            <div className="col-span-2">₹{Math.round(o.overtime_fee || 0)}</div>
                            <div className="col-span-3 text-white/60">{new Date(o.created_at).toLocaleString()}</div>
                        </div>
                    ))}
                </div>
            </section>
        </RoleLayout>
    );
}

export function AdminEscrow() {
    const [ledger, setLedger] = useState([]);
    useEffect(() => { api.get("/admin/escrow").then((r) => setLedger(r.data)); }, []);
    return (
        <RoleLayout role="admin" tabs={TABS}>
            <section className="px-6 md:px-10 py-10">
                <h1 className="font-heading uppercase text-4xl">Escrow ledger</h1>
                <p className="text-white/60 max-w-xl mt-2 text-sm">Every pre-auth hold, capture, and release routes through here. 10% platform fee is deducted on Keep.</p>
                <div className="mt-6 border border-white/10 font-mono text-xs" data-testid="admin-escrow-table">
                    <div className="grid grid-cols-12 p-3 border-b border-white/10 text-[10px] uppercase tracking-widest text-white/50">
                        <div className="col-span-3">Session</div>
                        <div className="col-span-2">Order</div>
                        <div className="col-span-1">₹</div>
                        <div className="col-span-2">Status</div>
                        <div className="col-span-2">Decision</div>
                        <div className="col-span-2">Overtime</div>
                    </div>
                    {ledger.map((t) => (
                        <div key={t.id} className="grid grid-cols-12 p-3 border-b border-white/10">
                            <div className="col-span-3 truncate">{t.session_id}</div>
                            <div className="col-span-2">#{t.order_id.slice(0, 6)}</div>
                            <div className="col-span-1">{Math.round(t.amount)}</div>
                            <div className={`col-span-2 ${t.status === "captured" ? "text-neon" : t.status === "released" ? "text-white/50" : t.status === "held" ? "text-volt" : "text-white/60"}`}>{t.status}</div>
                            <div className="col-span-2">{t.decision || "—"}</div>
                            <div className="col-span-2">₹{Math.round(t.overtime_fee || 0)}</div>
                        </div>
                    ))}
                </div>
            </section>
        </RoleLayout>
    );
}

export function AdminCatalog() {
    const [items, setItems] = useState([]);
    const load = () => api.get("/products").then((r) => setItems(r.data));
    useEffect(() => { load(); }, []);
    const override = async (id, current) => {
        const v = window.prompt(`New override price for this product (blank to clear).`, current ?? "");
        if (v === null) return;
        const price = v.trim() === "" ? null : parseFloat(v);
        await api.post(`/admin/products/${id}/override-price`, { admin_override_price: price });
        toast.success("Price override updated.");
        load();
    };
    return (
        <RoleLayout role="admin" tabs={TABS}>
            <section className="px-6 md:px-10 py-10">
                <h1 className="font-heading uppercase text-4xl">Catalog · price override</h1>
                <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4" data-testid="admin-catalog-grid">
                    {items.map((p) => (
                        <div key={p.id} className="border border-white/10 p-3">
                            <img src={p.image_url} alt={p.name} className="w-full aspect-square object-cover" />
                            <div className="mt-2 font-serif text-lg text-white">{p.name}</div>
                            <div className="font-mono text-xs text-white/60">{p.store_name}</div>
                            <div className="mt-2 flex items-baseline justify-between font-mono text-sm">
                                <span>Base ₹{Math.round(p.price)}</span>
                                <span className={p.admin_override_price != null ? "text-panic" : "text-white/40"}>
                                    {p.admin_override_price != null ? `Override ₹${Math.round(p.admin_override_price)}` : "no override"}
                                </span>
                            </div>
                            <button data-testid={`override-${p.id}`} onClick={() => override(p.id, p.admin_override_price)} className="mt-3 w-full py-2 border border-white/40 text-[10px] uppercase tracking-widest font-heading">Set override</button>
                        </div>
                    ))}
                </div>
            </section>
        </RoleLayout>
    );
}
