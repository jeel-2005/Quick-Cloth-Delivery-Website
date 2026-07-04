import { useState } from "react";
import api from "@/lib/api";
import { AlertOctagon } from "lucide-react";
import { toast } from "sonner";

export default function SosButton({ orderId = null, tone = "light" }) {
    const [busy, setBusy] = useState(false);

    const fire = async () => {
        if (busy) return;
        const confirm = window.confirm("Trigger SOS alert? Admin & authorities will be notified with your live GPS.");
        if (!confirm) return;
        setBusy(true);
        // Attempt browser geolocation; fallback to Bengaluru center.
        const getCoords = () => new Promise((resolve) => {
            if (!navigator.geolocation) return resolve({ lat: 22.3072, lng: 73.1812 });
            navigator.geolocation.getCurrentPosition(
                (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
                () => resolve({ lat: 22.3072, lng: 73.1812 }),
                { timeout: 3000 }
            );
        });
        try {
            const { lat, lng } = await getCoords();
            await api.post("/sos/trigger", { lat, lng, order_id: orderId, message: "Panic button pressed" });
            toast.success("SOS transmitted. Help is being dispatched.");
        } catch (e) {
            toast.error("Could not send SOS. Please call emergency services directly.");
        } finally {
            setBusy(false);
        }
    };

    const base = "inline-flex items-center gap-2 px-5 py-3 font-heading font-bold uppercase tracking-[0.2em] text-sm transition-all shadow-[0_0_20px_rgba(255,0,51,0.5)] hover:shadow-[0_0_35px_rgba(255,0,51,0.7)]";
    return (
        <button
            data-testid="sos-button"
            onClick={fire}
            disabled={busy}
            className={`${base} bg-panic text-white rounded-full ${busy ? "opacity-70" : ""}`}
        >
            <AlertOctagon className="w-4 h-4" />
            {busy ? "Transmitting…" : "SOS"}
        </button>
    );
}
