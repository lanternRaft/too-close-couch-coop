import { expect, it, vi } from "vitest";
import { measureFrames, formatResult } from "../src/couch/measure";
import { createDiagnostics } from "../src/couch/diagnostics";
import { Screens } from "../src/couch/view";
import html from "../src/couch/index.html?raw";

it("excludes shader warmup and averages wall time across complete screens", () => {
    const sample = measureFrames();
    for (let i = 0; i <= 20; i++) expect(sample(i * 50)).toBeUndefined();
    let result;
    for (let i = 1; i <= 40; i++) result = sample(1000 + i * 50);
    expect(result).toEqual({ ms: 50, frames: 40 });
    expect(formatResult(result!, 60)).toContain("20.0 FPS");
    expect(formatResult(result!, 60)).toContain("10.0 ms saved");
});

it("waits for enough frames even on a very slow GPU", () => {
    const sample = measureFrames();
    for (let i = 0; i < 19; i++) expect(sample(i * 500)).toBeUndefined();
    expect(sample(9500)).toEqual({ ms: 500, frames: 8 });
});


it("runs one variant per comparison and supports both clipboard and manual copy", async () => {
    document.body.innerHTML = html;
    const screens = new Screens();
    const prepare = vi.spyOn(screens, "prepare").mockResolvedValue();
    vi.spyOn(screens, "describe").mockReturnValueOnce([]).mockReturnValueOnce([])
        .mockReturnValue(["WebGPU · 2560 × 1600 px"]);
    const draw = vi.spyOn(screens, "draw").mockImplementation(() => {});
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const writeText = vi.fn().mockRejectedValueOnce(new Error("blocked")).mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    try {
        const menu = createDiagnostics(screens);
        // jsdom exposes <dialog> without the native modal methods.
        menu.dialog.showModal = () => { menu.dialog.open = true; };
        menu.dialog.close = () => { menu.dialog.open = false; };
        menu.open(undefined, 0);
        const button = (id: string) => document.querySelector<HTMLButtonElement>(id)!;
        button("#run").click();
        await vi.waitFor(() => expect(button("#run").disabled).toBe(false));
        expect(prepare.mock.calls[0][0].cars).toHaveLength(1);
        for (let time = 0; time <= 56000; time += 50) menu.frame(time);
        expect([...new Set(draw.mock.calls.map(([, test]) => test))]).toEqual([
            "baseline", "storm", "volume", "funnel", "ceiling", "veil", "land", "groundDetail",
            "grass", "shadows", "post", "props", "bits", "cars", "half", "performance", "repeat",
        ]);
        button("#copy").click();
        await vi.waitFor(() => expect(document.querySelector("textarea")!.hidden).toBe(false));
        const text = document.querySelector("textarea")!.value;
        expect(text).toContain("WebGPU · 2560 × 1600 px");
        expect(text).toContain("pixel ratio");
        expect(text).toContain("Funnel march off");
        expect(text).toContain("High · repeat");
        expect(text).toContain(navigator.userAgent);
        expect(text).toContain("Vegetation off · 20.0 FPS · 50.0 ms");
        button("#copy").click();
        expect(writeText).toHaveBeenLastCalledWith(text);
        button("#close").click();
        expect(menu.dialog.open).toBe(false);
    } finally {
        getContext.mockRestore();
        Reflect.deleteProperty(navigator, "clipboard");
        document.body.innerHTML = "";
    }
});
