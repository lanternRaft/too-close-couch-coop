// One sample after all cameras draw. Simulation time is capped on slow frames.
export class FrameRate {
    private since?: number;
    private frames = 0;

    reset() {
        this.since = undefined;
        this.frames = 0;
    }

    sample(now: number) {
        if (this.since === undefined) {
            this.since = now;
            return;
        }
        this.frames++;
        const elapsed = now - this.since;
        if (elapsed < 500) return;
        const fps = Math.round((1000 * this.frames) / elapsed);
        this.since = now;
        this.frames = 0;
        return fps;
    }
}
