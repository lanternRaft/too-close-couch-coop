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
    const draw = await new Promise<Pane>((resolve, reject) => {
        script.onerror = () => reject(new Error("Could not load storm.js"));
        script.onload = () => {
            const api = (frame.contentWindow as Window & { TooClose?: { createPane: typeof createPane } })
                .TooClose;
            if (!api) reject(new Error("Storm renderer did not initialize"));
            else resolve(api.createPane());
        };
        page.head.append(script);
    });
    return { frame, draw };
}

export class Screens {
    private panes: Awaited<ReturnType<typeof loadPane>>[] = [];
    async prepare(round: Round) {
        this.clear();
        this.panes = await Promise.all(splitViews(round.cars.length, 100, 100).map(loadPane));
        this.draw(round);
    }
    draw(round: Round) {
        this.panes.forEach(({ draw }, seat) => draw(round, seat, paint));
    }
    clear() {
        document.querySelectorAll(".chase-pane").forEach((frame) => frame.remove());
        this.panes = [];
    }
}
