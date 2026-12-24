import type { Part } from "../views/stage";

export const cases = {
    baseline: "High · baseline",
    storm: "Storm & sky off",
    volume: "Storm volume frozen",
    funnel: "Funnel march off",
    ceiling: "Cloud march off",
    veil: "Funnel overlay off",
    land: "Terrain off",
    groundDetail: "Fine ground detail off",
    grass: "Vegetation off",
    shadows: "Shadow updates frozen",
    post: "Post-processing off",
    props: "Buildings & trees off",
    bits: "Debris & particles off",
    cars: "Vehicles off",
    half: "Half resolution",
    performance: "Performance preset",
    repeat: "High · repeat",
} satisfies Record<Part, string> & Record<string, string>;

export type Trial = keyof typeof cases;
export type Result = { ms: number; frames: number };

// Sample consecutive animation frames, independent of the capped simulation clock.
// Wait through the scene's 12 warmup draws and at least a second per variant.
export function measureFrames() {
    let first: number | undefined;
    let start: number | undefined;
    let warm = 0, frames = 0;
    return (now: number): Result | undefined => {
        first ??= now;
        if (start === undefined) {
            if (++warm >= 12 && now - first >= 1000) start = now;
            return;
        }
        frames++;
        const elapsed = now - start;
        if (elapsed >= 2000 && frames >= 8) return { ms: elapsed / frames, frames };
    };
}

export function formatResult({ ms }: Result, baseline?: number) {
    const timing = `${(1000 / ms).toFixed(1)} FPS · ${ms.toFixed(1)} ms`;
    if (baseline === undefined) return timing;
    const delta = baseline - ms;
    return timing + ` · ${Math.abs(delta).toFixed(1)} ms ${delta >= 0 ? "saved" : "slower"}`;
}
