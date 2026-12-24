import { high } from "../views/detail";
import type { Level } from "../views/level";
import type { Trial } from "./measure";

// A zero step count disables just that march during diagnostics.
const profiles: Partial<Record<Trial, Level>> = {
    funnel: { ...high, storm: [0, high.storm[1]] },
    ceiling: { ...high, storm: [high.storm[0], 0] },
    groundDetail: { ...high, hasFineGround: false },
    performance: { ...high, storm: [40, 15], sky: 0.36, skyRatio: 1 },
};

export function profileFor(mode?: Trial) {
    return mode ? profiles[mode] ?? high : high;
}

export function ratioFor(mode: Trial | undefined, dpr: number) {
    if (mode === "performance") return Math.min(1, dpr);
    return mode === "half" ? dpr / 2 : dpr;
}
