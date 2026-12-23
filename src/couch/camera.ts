// WebGL uses the lower left as the viewport origin. Seats read top to bottom.
export function splitViews(players: number, width: number, height: number) {
    const cols = players > 2 ? 2 : 1;
    const rows = players > 1 ? 2 : 1;
    const w = width / cols,
        h = height / rows;
    return Array.from(
        { length: cols * rows },
        (_, i) => [(i % cols) * w, height - (1 + Math.floor(i / cols)) * h, w, h] as const,
    );
}

// A slow dolly and crane movement independent of the funnel's fast rotation.
// Using the simulation clock freezes the shot when the players pause.
export function orbit(seconds: number) {
    const angle = seconds * 0.095 + 0.62;
    const radius = 127 + 19 * Math.sin(seconds * 0.14);
    return {
        x: Math.sin(angle) * radius,
        y: 32 + 19 * Math.sin(seconds * 0.18),
        z: Math.cos(angle) * radius,
    };
}
