export enum RoundPhase {
    /** The cars wait on the road, engines on. */
    Ready = "ready",
    Storm = "storm",
    Over = "over",
}

export const stormSeconds = 180;
/** What a second as the closest car is worth, at the least. */
export const pointsPerSecond = 50;
/** The nearer the funnel, the more a reading pays: metres, and times how
 *  much. */
export const paceSteps = [
    { within: 28, times: 3 },
    { within: 36, times: 2 },
] as const;
/** Judged on the whole metres the driver is shown. */
export const readPaceStep = (distance: number) => paceSteps.find((step) => Math.round(distance) <= step.within)?.times ?? 1;
/** Points a second for the closest car, this far off. */
export const readPace = (distance: number) => pointsPerSecond * readPaceStep(distance);
