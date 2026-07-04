import { useEffect, useRef } from "react";
import { WS_BASE } from "@/lib/api";

export function useWebSocket(channel, onMessage) {
    const wsRef = useRef(null);

    useEffect(() => {
        if (!channel) return;
        const url = `${WS_BASE}/${channel}`;
        const ws = new WebSocket(url);
        wsRef.current = ws;
        ws.onmessage = (e) => {
            try { onMessage?.(JSON.parse(e.data)); } catch { /* keepalive text */ }
        };
        ws.onclose = () => { wsRef.current = null; };
        const ka = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) ws.send("ping");
        }, 25000);
        return () => { clearInterval(ka); try { ws.close(); } catch {} };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [channel]);

    return wsRef;
}
