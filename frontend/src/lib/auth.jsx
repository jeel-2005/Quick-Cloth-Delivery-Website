import { createContext, useContext, useEffect, useState } from "react";
import api from "@/lib/api";

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(() => {
        const raw = localStorage.getItem("user");
        return raw ? JSON.parse(raw) : null;
    });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const token = localStorage.getItem("token");
        if (!token) { setLoading(false); return; }
        api.get("/auth/me")
            .then((r) => { setUser(r.data); localStorage.setItem("user", JSON.stringify(r.data)); })
            .catch(() => { localStorage.removeItem("token"); localStorage.removeItem("user"); setUser(null); })
            .finally(() => setLoading(false));
    }, []);

    const signIn = async ({ email, otp_code }) => {
        const r = await api.post("/auth/verify-otp", { email, otp_code });
        localStorage.setItem("token", r.data.access_token);
        localStorage.setItem("user", JSON.stringify(r.data.user));
        setUser(r.data.user);
        return r.data.user;
    };

    const signOut = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        setUser(null);
    };

    return (
        <AuthCtx.Provider value={{ user, setUser, loading, signIn, signOut }}>
            {children}
        </AuthCtx.Provider>
    );
}

export const useAuth = () => useContext(AuthCtx);
