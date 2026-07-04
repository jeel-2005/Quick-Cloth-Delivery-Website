import { useEffect, useState } from "react";

/**
 * Countdown timer synced from server_now → try_on_ends_at.
 * Colour flips to panic below 2 min. Reports overtime as negative seconds.
 */
export function useCountdown(endsAtIso) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const t = setInterval(() => setNow(Date.now()), 500);
        return () => clearInterval(t);
    }, []);
    if (!endsAtIso) return { total: 0, mm: "--", ss: "--", overtime: false, danger: false };
    const end = new Date(endsAtIso).getTime();
    const diff = Math.floor((end - now) / 1000);
    const overtime = diff < 0;
    const abs = Math.abs(diff);
    const mm = String(Math.floor(abs / 60)).padStart(2, "0");
    const ss = String(abs % 60).padStart(2, "0");
    return {
        total: diff,
        mm, ss,
        overtime,
        danger: !overtime && diff <= 120,
    };
}

export default function Timer({ endsAt, tone = "light", "data-testid": tid = "tryon-timer" }) {
    const { mm, ss, overtime, danger } = useCountdown(endsAt);
    const colorClass = overtime
        ? "text-panic"
        : danger
            ? "text-panic"
            : tone === "dark" ? "text-white" : "text-ink";
    return (
        <div className="flex flex-col items-start" data-testid={tid}>
            <div className={`text-xs uppercase tracking-[0.35em] mb-2 font-heading ${tone === 'dark' ? 'text-white/60' : 'text-stone'}`}>
                {overtime ? "Overtime accruing" : "Try-on window"}
            </div>
            <div className={`font-mono font-black text-6xl md:text-7xl tabular-nums tracking-tighter leading-none ${colorClass} ${danger || overtime ? 'animate-pulse' : ''}`}>
                {overtime ? "+" : ""}{mm}:{ss}
            </div>
        </div>
    );
}
