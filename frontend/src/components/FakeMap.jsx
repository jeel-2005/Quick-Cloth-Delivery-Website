import { useEffect, useRef, useState } from "react";

/**
 * Mock GPS map — draws a grid canvas with an animated pin moving from an origin
 * to a destination. Used both on the customer live-tracking view and the agent
 * active-order view. Purely visual (no real map tiles).
 */
export default function FakeMap({
    origin = { lat: 12.9784, lng: 77.6408 },
    destination = { lat: 12.9716, lng: 77.5946 },
    tone = "dark",
    height = 320,
    label = "AGT-01",
    running = true,
}) {
    const canvasRef = useRef(null);
    const [t, setT] = useState(0);

    useEffect(() => {
        if (!running) return;
        const id = setInterval(() => setT((v) => (v + 0.01) % 1.0), 120);
        return () => clearInterval(id);
    }, [running]);

    useEffect(() => {
        const cvs = canvasRef.current; if (!cvs) return;
        const ctx = cvs.getContext("2d");
        const w = cvs.width; const h = cvs.height;
        const dark = tone === "dark";
        ctx.fillStyle = dark ? "#0A0A0A" : "#FAF9F6";
        ctx.fillRect(0, 0, w, h);
        // grid
        ctx.strokeStyle = dark ? "#1e1e1e" : "#e5e5e5";
        ctx.lineWidth = 1;
        for (let x = 0; x < w; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
        for (let y = 0; y < h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

        // route line
        const p1 = { x: w * 0.15, y: h * 0.75 };
        const p2 = { x: w * 0.85, y: h * 0.25 };
        ctx.strokeStyle = dark ? "#007AFF" : "#0A0A0A";
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        // gentle curve
        ctx.bezierCurveTo(p1.x + w * 0.2, p1.y - h * 0.2, p2.x - w * 0.2, p2.y + h * 0.25, p2.x, p2.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // customer marker
        ctx.fillStyle = dark ? "#FFFFFF" : "#0A0A0A";
        ctx.fillRect(p2.x - 6, p2.y - 6, 12, 12);
        ctx.fillStyle = dark ? "#FFFFFF" : "#0A0A0A";
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        ctx.fillText("DROP", p2.x + 10, p2.y + 4);

        // agent moving marker on bezier
        const b = (t) => {
            const mt = 1 - t;
            const x = mt*mt*mt*p1.x + 3*mt*mt*t*(p1.x + w*0.2) + 3*mt*t*t*(p2.x - w*0.2) + t*t*t*p2.x;
            const y = mt*mt*mt*p1.y + 3*mt*mt*t*(p1.y - h*0.2) + 3*mt*t*t*(p2.y + h*0.25) + t*t*t*p2.y;
            return { x, y };
        };
        const pos = b(t);
        // pulse ring
        ctx.beginPath();
        ctx.fillStyle = "rgba(0,255,102,0.25)";
        ctx.arc(pos.x, pos.y, 20 + Math.sin(t * Math.PI * 8) * 6, 0, Math.PI * 2);
        ctx.fill();
        // dot
        ctx.fillStyle = "#00FF66";
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = dark ? "#FFFFFF" : "#0A0A0A";
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        ctx.fillText(label, pos.x + 12, pos.y - 8);
    }, [t, tone, label]);

    return (
        <div className="relative" data-testid="fake-map">
            <canvas
                ref={canvasRef}
                width={800}
                height={height}
                className="w-full block"
                style={{ height, background: tone === "dark" ? "#0A0A0A" : "#FAF9F6" }}
            />
            <div className={`absolute top-3 left-3 px-2 py-1 font-mono text-[10px] uppercase tracking-widest ${tone === "dark" ? "bg-white/10 text-white" : "bg-black/80 text-white"}`}>
                LIVE • MOCK GPS
            </div>
        </div>
    );
}
