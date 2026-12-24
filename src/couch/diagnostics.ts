import { Round } from "./game";
import { cases, formatResult, measureFrames, type Result, type Trial } from "./measure";
import type { Screens } from "./view";

function gpuLabel() {
    // Chrome can expose the GPU model through ANGLE even if WebGPU limits adapter details.
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return "Unavailable";
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const label = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return String(label);
}

// Chrome's compatibility UA can say "Intel Mac" on Apple Silicon.
async function clientDetails() {
    const data = (navigator as Navigator & {
        userAgentData?: {
            getHighEntropyValues(keys: string[]): Promise<{
                platform?: string; platformVersion?: string; architecture?: string;
                fullVersionList?: { brand: string; version: string }[];
            }>;
        };
    }).userAgentData;
    if (!data) return "";
    const hints = await data.getHighEntropyValues(["architecture", "platformVersion", "fullVersionList"]);
    const chrome = hints.fullVersionList?.find(({ brand }) => brand === "Google Chrome");
    return [hints.platform, hints.platformVersion, hints.architecture, chrome && "Chrome " + chrome.version]
        .filter(Boolean).join(" ");
}

function resolution() {
    return `Window ${innerWidth} × ${innerHeight} CSS px · pixel ratio ${devicePixelRatio} · screen ${screen.width} × ${screen.height} CSS px`;
}

export function createDiagnostics(screens: Screens) {
    const dialog = document.querySelector<HTMLDialogElement>("#diagnostics")!;
    const run = dialog.querySelector<HTMLButtonElement>("#run")!;
    const copy = dialog.querySelector<HTMLButtonElement>("#copy")!;
    const status = dialog.querySelector<HTMLElement>("#progress")!;
    const fallback = dialog.querySelector("textarea")!;
    const trials = Object.keys(cases) as Trial[];
    const rows = new Map<Trial, HTMLButtonElement>();
    const results = new Map<Trial, Result>();
    let gpu: string | undefined;
    let details = "";
    let scene: Round | undefined;
    let preview = false;
    let preparing = false;
    let queue: Trial[] = [];
    let sample = measureFrames();
    let size = "";
    let panes: string[] = [];
    let performancePanes: string[] = [];

    for (const trial of trials) {
        const row = document.createElement("button");
        row.append(cases[trial], document.createElement("output"));
        row.onclick = () => start([trial]);
        dialog.querySelector("#trials")!.append(row);
        rows.set(trial, row);
    }

    function reset() {
        results.clear();
        performancePanes = [];
        for (const row of rows.values()) row.querySelector("output")!.textContent = "Test";
        fallback.hidden = true;
        copy.textContent = "Copy report";
    }

    function finish(message: string) {
        queue = [];
        status.textContent = message;
        run.textContent = "Run all";
        for (const row of rows.values()) {
            row.disabled = false;
            row.classList.remove("active");
        }
    }

    function updateDevice() {
        size = resolution();
        dialog.querySelector("#device")!.textContent = gpu + " · " + size;
    }

    function start(list: Trial[]) {
        if (!scene || preparing) return;
        if (size !== resolution() || list.includes("baseline")) reset();
        updateDevice();
        if (!results.has("baseline") && list[0] !== "baseline") list.unshift("baseline");
        queue = list;
        sample = measureFrames();
        copy.textContent = "Copy report";
        fallback.hidden = true;
        for (const row of rows.values()) row.disabled = true;
        run.textContent = "Stop";
        if (preview && !screens.describe().length) {
            preparing = true;
            run.disabled = true;
            status.textContent = "Loading the scene and compiling shaders…";
            const current = scene;
            void screens.prepare(current).then(() => {
                if (scene === current) panes = screens.describe();
            }).catch((error) => {
                if (scene !== current) return;
                screens.clear();
                finish("Could not load the renderer. " + String(error));
            }).finally(() => {
                if (scene === current) preparing = run.disabled = false;
            });
        }
    }
    run.onclick = () => {
        if (queue.length) finish("Stopped. Completed tests are ready to copy.");
        else start([...trials]);
    };

    function report() {
        return [
            "Too Close · High v2 · fixed camera · wall-clock frame intervals",
            ...(details ? [details] : []),
            "User agent · " + navigator.userAgent,
            `Logical CPUs ${navigator.hardwareConcurrency || "unknown"} · WebGL GPU ${gpu}`,
            results.size ? size : resolution(),
            `${scene?.cars.length} driver(s) · ${preview ? "lobby test" : "paused chase"} · seed ${scene?.seed} · ${scene?.seconds.toFixed(1)} s`,
            ...(panes.length ? panes.map((pane, i) => `Camera ${i + 1} at ${results.has("baseline") ? "baseline" : "opening"} · ${pane}`) :
                ["Renderer not measured yet. Run a test for the active backend and canvas size."]),
            ...performancePanes.map((pane, i) => `Camera ${i + 1} in Performance · ${pane}`),
            ...Array.from(results, ([trial, result]) =>
                cases[trial] + " · " + formatResult(result, trial === "baseline" ? undefined : results.get("baseline")?.ms)
                + " · " + result.frames + " intervals"),
        ].join("\n");
    }
    copy.onclick = async () => {
        const text = report();
        try {
            await navigator.clipboard.writeText(text);
            copy.textContent = "Copied!";
        } catch {
            fallback.hidden = false;
            fallback.value = text;
            fallback.focus();
            fallback.select();
            copy.textContent = "Select & copy below";
        }
    };

    function stop() {
        if (preview) screens.clear();
        scene = undefined;
        preparing = run.disabled = false;
        finish("");
        dialog.close();
    }
    dialog.oncancel = (event) => {
        event.preventDefault();
        stop();
    };
    dialog.querySelector<HTMLButtonElement>("#close")!.onclick = stop;
    document.addEventListener("visibilitychange", () => {
        if (document.hidden && queue.length) finish("Tab hidden. Run again while this tab is visible.");
    });

    return {
        dialog,
        open(round: Round | undefined, count: number) {
            preview = !round;
            scene = round ?? new Round(count || 1, 42);
            if (!gpu) {
                gpu = gpuLabel();
                void clientDetails().then((info) => { details = info; }).catch(() => {
                    // Some privacy settings expose only the standard user agent.
                });
            }
            reset();
            panes = screens.describe();
            updateDevice();
            finish(`${scene.cars.length} driver(s) · Run all or select a single test. Keep this tab visible.`);
            dialog.showModal();
        },
        frame(now: number) {
            if (!scene || preparing || !queue.length) return;
            if (resolution() !== size) {
                reset();
                updateDevice();
                panes = [];
                finish("Window changed. Run again for comparable results.");
                return;
            }
            const trial = queue[0];
            const row = rows.get(trial)!;
            if (!row.classList.contains("active")) {
                row.classList.add("active");
                row.scrollIntoView?.({ block: "nearest" });
                status.textContent = `Testing ${cases[trial]} · ${queue.length} remaining`;
            }
            try {
                screens.draw(scene, trial);
                const result = sample(now);
                if (!result) return;
                if (trial === "baseline") panes = screens.describe();
                if (trial === "performance") performancePanes = screens.describe();
                results.set(trial, result);
                copy.textContent = "Copy report";
                fallback.hidden = true;
                row.querySelector("output")!.textContent = formatResult(result, trial === "baseline" ? undefined : results.get("baseline")?.ms);
                row.classList.remove("active");
                queue.shift();
                sample = measureFrames();
                if (!queue.length) finish("Done. Copy the report and paste it into chat.");
            } catch (error) {
                finish("Test failed. " + String(error));
            }
        },
    };
}
