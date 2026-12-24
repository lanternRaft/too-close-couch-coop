import type { Trial } from "./measure";
import { paints } from "../views/car/paints";
import { splitViews } from "./camera";
import type { Round } from "./game";
import type { createPane } from "./pane";

const paint = [3, 9, 8, 7];
export const colors = paint.map((i) => paints[i]);
type Pane = Awaited<ReturnType<typeof createPane>>;

// The original game stores camera springs, particle pools and TSL uniforms at
// module scope. Give each camera its own document so those stay independent.
async function loadPane([left, bottom, width, height]: readonly number[], seat: number) {
    const frame = document.createElement("iframe");
    frame.className = "chase-pane";
    frame.title = "Camera " + (seat + 1);
    frame.tabIndex = -1;
    Object.assign(frame.style, {
        position: "absolute",
        border: "none",
        pointerEvents: "none",
        left: left + "%",
        bottom: bottom + "%",
        width: width + "%",
        height: height + "%",
    });
    document.body.prepend(frame);
    const page = frame.contentDocument!;
    page.documentElement.style.overflow = "hidden";
    const script = page.createElement("script");
    script.src = new URL("storm.js", document.baseURI).href;
    const pane = await new Promise<Pane>((resolve, reject) => {
        script.onerror = () => reject(new Error("Could not load storm.js"));
        script.onload = () => {
            const api = (frame.contentWindow as Window & { TooClose?: { createPane: typeof createPane } })
                .TooClose;
            if (!api) reject(new Error("Storm renderer did not initialize"));
            else resolve(api.createPane());
        };
        page.head.append(script);
    });
    return { frame, ...pane };
}

export class Screens {
    performanceMode = false;
    private generation = 0;
    private panes: Awaited<ReturnType<typeof loadPane>>[] = [];
    async prepare(round: Round) {
        this.clear();
        const generation = this.generation;
        const panes = await Promise.all(splitViews(round.cars.length, 100, 100).map(loadPane));
        if (generation !== this.generation) return;
        this.panes = panes;
        this.draw(round);
    }
    describe() {
        return this.panes.map(({ describe }) => describe());
    }
    draw(round: Round, trial?: Trial) {
        this.panes.forEach(({ draw }, seat) => draw(round, seat, paint, trial, this.performanceMode));
    }
    clear() {
        this.generation++;
        document.querySelectorAll(".chase-pane").forEach((frame) => frame.remove());
        this.panes = [];
    }
}
