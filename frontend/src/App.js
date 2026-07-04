import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";

import { AuthProvider, useAuth } from "@/lib/auth";
import Login from "@/pages/Login";
import CustomerDiscover from "@/pages/customer/Discover";
import CustomerProductDetail from "@/pages/customer/ProductDetail";
import CustomerOrders from "@/pages/customer/Orders";
import CustomerOrderDetail from "@/pages/customer/OrderDetail";
import ShopDashboard from "@/pages/shop/Dashboard";
import ShopCatalog from "@/pages/shop/Catalog";
import AgentBoard from "@/pages/agent/Board";
import AgentActive from "@/pages/agent/ActiveOrder";
import AdminSos from "@/pages/admin/SosCenter";
import { AdminUsers, AdminOrders, AdminEscrow, AdminCatalog } from "@/pages/admin/OtherPages";

function RoleRoute({ role, children }) {
    const { user, loading } = useAuth();
    if (loading) return <div className="p-10 font-mono">Loading…</div>;
    if (!user) return <Navigate to="/" replace />;
    if (user.role !== role) return <Navigate to={`/${user.role}`} replace />;
    return children;
}

function RootRedirect() {
    const { user, loading } = useAuth();
    if (loading) return <div className="p-10 font-mono">Loading…</div>;
    if (user) return <Navigate to={`/${user.role}`} replace />;
    return <Login />;
}

export default function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Toaster position="top-right" richColors closeButton />
                <Routes>
                    <Route path="/" element={<RootRedirect />} />

                    {/* Customer */}
                    <Route path="/customer" element={<RoleRoute role="customer"><CustomerDiscover /></RoleRoute>} />
                    <Route path="/customer/product/:id" element={<RoleRoute role="customer"><CustomerProductDetail /></RoleRoute>} />
                    <Route path="/customer/orders" element={<RoleRoute role="customer"><CustomerOrders /></RoleRoute>} />
                    <Route path="/customer/order/:id" element={<RoleRoute role="customer"><CustomerOrderDetail /></RoleRoute>} />

                    {/* Shop */}
                    <Route path="/shop" element={<RoleRoute role="shop"><ShopDashboard /></RoleRoute>} />
                    <Route path="/shop/catalog" element={<RoleRoute role="shop"><ShopCatalog /></RoleRoute>} />

                    {/* Agent */}
                    <Route path="/agent" element={<RoleRoute role="agent"><AgentBoard /></RoleRoute>} />
                    <Route path="/agent/active" element={<RoleRoute role="agent"><AgentActive /></RoleRoute>} />

                    {/* Admin */}
                    <Route path="/admin" element={<RoleRoute role="admin"><AdminSos /></RoleRoute>} />
                    <Route path="/admin/users" element={<RoleRoute role="admin"><AdminUsers /></RoleRoute>} />
                    <Route path="/admin/orders" element={<RoleRoute role="admin"><AdminOrders /></RoleRoute>} />
                    <Route path="/admin/escrow" element={<RoleRoute role="admin"><AdminEscrow /></RoleRoute>} />
                    <Route path="/admin/catalog" element={<RoleRoute role="admin"><AdminCatalog /></RoleRoute>} />

                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </BrowserRouter>
        </AuthProvider>
    );
}
