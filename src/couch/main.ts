import { createDiagnostics } from "./diagnostics";
import { FrameRate } from "./fps";
import { Crew, controls, Round, duration } from "./game";
import { Screens, colors } from "./view";
import { CarMode } from "../car/drive";
import funnel from "../assets/sounds/funnel.ogg?url";
import engine from "../assets/sounds/idle.ogg?url";
import ignition from "../assets/sounds/launch-round.ogg?url";

const menu = document.querySelector<HTMLElement>("#menu")!;
const hud = document.querySelector<HTMLElement>("#hud")!;
const goal = document.querySelector<HTMLElement>("#goal")!;
const slots = document.querySelector<HTMLElement>("#slots")!;
const action = document.querySelector<HTMLElement>("#action")!;
const cpuHint = document.querySelector<HTMLElement>("#cpu-hint")!;
const fps = document.querySelector<HTMLElement>("#fps")!;
const fpsState = document.querySelector<HTMLElement>("#fps-state")!;
const rate = new FrameRate();
let displayFps = false;
try {
    displayFps = localStorage.getItem("couch.displayFps") === "1";
} catch {
    // Offline browsers may disable storage for local files.
}
const crew = new Crew();
const keys = new Set<string>();
addEventListener("keydown", (e) => {
    if (e.code === "KeyP" && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (!diagnostics.dialog.open) openDiagnostics();
        return;
    }
    if (e.code === "Enter" && e.target instanceof HTMLButtonElement) return;
    if (!diagnostics.dialog.open) keys.add(e.code);
});
addEventListener("keyup", (e) => keys.delete(e.code));
const wind = new Audio(funnel),
    motor = new Audio(engine),
    start = new Audio(ignition);
wind.loop = motor.loop = true;
motor.preservesPitch = false;
motor.volume = 0.32;
function play(sound: HTMLAudioElement) {
    void sound.play().catch(() => {});
}
let round: Round | undefined;
let paused = false;
let loading = false;
const screens = new Screens();
const graphics = document.querySelector<HTMLButtonElement>("#graphics")!;
function showGraphics() {
    graphics.textContent = screens.performanceMode ? "Graphics · Performance" : "Graphics · High";
    graphics.setAttribute("aria-pressed", String(screens.performanceMode));
}
try {
    screens.performanceMode = localStorage.getItem("couch.performance") === "1";
} catch {
    // The local file launcher may have storage disabled.
}
showGraphics();
graphics.onclick = () => {
    screens.performanceMode = !screens.performanceMode;
    showGraphics();
    graphics.blur();
    try {
        localStorage.setItem("couch.performance", screens.performanceMode ? "1" : "0");
    } catch {
        // Keep this session's selection.
    }
};
const diagnostics = createDiagnostics(screens);
const diagnose = document.querySelector<HTMLButtonElement>("#diagnose")!;
function openDiagnostics() {
    if (loading) return;
    pause();
    diagnostics.open(round, crew.count);
}
diagnose.onclick = openDiagnostics;
diagnostics.dialog.onclose = () => {
    diagnose.blur();
    keys.clear();
};
const keyboard = -2;
const previous = new Map<number, number[]>();

function panels() {
    graphics.disabled = diagnose.disabled = loading;
    menu.hidden = !!round && !paused && !round.done;
    hud.hidden = !menu.hidden;
    fpsState.textContent = displayFps ? "On" : "Off";
    fps.hidden = !displayFps || !menu.hidden;
    fps.textContent = "";
    rate.reset();
    if (menu.hidden) {
        play(motor);
        play(wind);
        return;
    }
    wind.pause();
    motor.pause();
    document.querySelector("h1")!.textContent = !round
        ? "Too Close"
        : round.done
          ? round.total >= round.goal
              ? "Goal reached"
              : "Time up"
          : "Paused";
    goal.innerHTML = round
        ? `Team score &nbsp; ${round.total} / ${round.goal}`
        : "Stay within 92 m of the storm. Get closer for double or triple points.<br>Keep outside the red ring. Earn 4,500 points per driver together in 3 minutes.";
    cpuHint.hidden = !!round;
    slots.innerHTML = Array.from({ length: round ? crew.count : 4 }, (_, i) => {
        const id = crew.ids[i];
        const cpu = i >= crew.ids.length && i < crew.count;
        const label = cpu ? "CPU " + (i + 1) : "P" + (i + 1);
        let status = "Ready";
        if (i >= crew.count) status = "✕ &nbsp; Join";
        else if (id === -1) status = "Reconnect";
        else if (round) status = Math.floor(round.scores[i]) + " pts";
        else if (id === keyboard) status = "Keyboard";
        return `<div style="color:${i >= crew.count ? "#97a4b5" : colors[i]}">${label}<small>${status}</small></div>`;
    }).join("");
    action.textContent = crew.missing
        ? "✕  Rejoin   ·   ○  Lobby"
        : !crew.count
          ? "✕  Join crew    /    Enter on keyboard"
          : round
            ? round.done
                ? "Options  Rematch   ·   ○  Lobby"
                : "Options  Resume   ·   ○  Lobby"
            : !crew.ids.length
              ? "Options / Enter  Start CPU run   ·   ✕ / Shift  Join"
              : "Options  Start chase   ·   ○  Leave";
}
function pause() {
    keys.clear();
    if (round && !round.done) {
        paused = true;
        panels();
    }
}
addEventListener("blur", pause);
addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
});

function bindHud(area: Element) {
    const [, team, timer, distance] = area.querySelectorAll("strong");
    return {
        team, timer, distance,
        boost: area.querySelector("meter")!,
        arrow: area.querySelector("i")!,
        escape: area.querySelector("span")!,
    };
}
let displays: ReturnType<typeof bindHud>[] = [];

function launch() {
    const match = new Round(crew.count, Math.floor(Math.random() * 1e8) + 1, crew.cpuCount);
    round = match;
    paused = false;
    hud.dataset.count = String(crew.count);
    hud.innerHTML = match.cars
        .map(
            (_, i) =>
                `<section style="color:${colors[i]}"><header><strong>${match.label(i)}</strong><strong></strong><strong></strong></header><aside><i>▲</i><span hidden>✕  BOOST TO ESCAPE</span></aside><footer><strong></strong><strong>BOOST <meter min="0" max="1"></meter></strong></footer></section>`,
        )
        .join("");
    displays = match.cars.map((_, i) => bindHud(hud.children[i]));
    if (crew.count === 3) {
        hud.insertAdjacentHTML(
            "beforeend",
            '<section class="storm-cam" aria-label="Tornado camera"><span>STORM CAM</span></section>',
        );
    }
    loading = graphics.disabled = diagnose.disabled = true;
    action.textContent = "Loading storm and vehicle shaders…";
    screens
        .prepare(round)
        .then(() => {
            loading = false;
            play(start);
            panels();
        })
        .catch(failed);
}
function setText(label: HTMLElement, value: string) {
    if (label.textContent !== value) label.textContent = value;
}

function updateHud(r: Round) {
    const left = Math.ceil(duration - r.seconds);
    const time = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
    const score = `TEAM  ${r.total} / ${r.goal}`;
    let nearest = Infinity, fastest = 0;
    r.cars.forEach((car, i) => {
        const ui = displays[i];
        const distance = r.distance(i);
        nearest = Math.min(nearest, distance);
        fastest = Math.max(fastest, car.velocity.length());
        setText(ui.team, score);
        setText(ui.timer, time);
        setText(ui.distance, Math.round(distance) + " m   +" + r.rate(i) + "/s");
        if (ui.boost.value !== car.boost) ui.boost.value = car.boost;
        const lifted = car.mode === CarMode.Lifted;
        if (ui.arrow.hidden !== lifted) {
            ui.arrow.hidden = lifted;
            ui.escape.hidden = !lifted;
        }
        if (!lifted) {
            const angle = Math.atan2(r.storm.x - car.position.x, car.position.z - r.storm.z) + car.yaw;
            ui.arrow.style.transform = `rotate(${angle}rad)`;
        }
    });
    wind.volume = Math.min(0.65, 35 / Math.max(1, nearest));
    motor.playbackRate = 0.85 + fastest / 25;
}
function poll() {
    const devices = new Map<number, { x: number; b: number[] }>();
    for (const pad of navigator.getGamepads()) {
        if (pad?.connected && pad.mapping === "standard")
            devices.set(pad.index, { x: pad.axes[0] ?? 0, b: pad.buttons.map((b) => b.value) });
    }
    const key = (code: string) => Number(keys.has(code));
    devices.set(keyboard, {
        x: key("KeyD") - key("KeyA"),
        b: [
            key("ShiftLeft"),
            key("Escape"),
            key("Space"),
            key("KeyF"),
            key("KeyQ"),
            key("KeyE"),
            key("KeyS"),
            key("KeyW"),
            0,
            key("Enter"),
        ],
    });
    for (const id of previous.keys())
        if (!devices.has(id)) {
            previous.delete(id);
            if (crew.ids.includes(id)) {
                crew.disconnect(id, !!round);
                paused = !!round;
                panels();
            }
        }
    let toggled = false;
    for (const [id, { b }] of devices) {
        const last = previous.get(id) ?? [];
        previous.set(id, b);
        const press = (n: number) => b[n] > 0.5 && !(last[n] > 0.5);
        if (!menu.hidden && press(3)) {
            displayFps = !displayFps;
            try {
                localStorage.setItem("couch.displayFps", displayFps ? "1" : "0");
            } catch {
                // Keep the selection for this session.
            }
            panels();
        }
        const joined = crew.ids.includes(id);
        if (!round && (press(4) || press(5))) {
            crew.adjustCPUs(press(5) ? 1 : -1);
            panels();
        }
        const cpuOnly = !crew.ids.length && crew.cpuCount > 0;
        if (!joined && (press(0) || (!cpuOnly && press(9)))) {
            crew.join(id, !!round);
            panels();
            continue;
        }
        if (press(1) && !menu.hidden) {
            if (round) {
                screens.clear();
                round = undefined;
                paused = false;
                crew.ids = crew.ids.filter((i) => i !== -1);
            } else crew.disconnect(id, false);
            panels();
        } else if ((joined || cpuOnly) && press(9) && !crew.missing && !toggled) {
            toggled = true;
            if (!round || round.done) {
                launch();
                break;
            } else {
                paused = !paused;
                panels();
            }
        }
    }
    return crew.ids.map((id) => {
        const pad = devices.get(id);
        return controls(pad?.x ?? 0, pad?.b ?? []);
    });
}

function failed(error: unknown) {
    console.error(error);
    screens.clear();
    round = undefined;
    paused = loading = false;
    panels();
    goal.textContent = "Storm renderer failed. Use a WebGPU or WebGL 2 browser. " + String(error);
}

panels();
let last = performance.now(),
    debt = 0;
function frame(now: number) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (diagnostics.dialog.open) {
        diagnostics.frame(now);
    } else if (!loading) {
        const input = poll();
        if (round && !loading && !paused && !round.done) {
            debt += elapsed;
            while (debt >= 1 / 60) {
                round.tick(input);
                debt -= 1 / 60;
            }
            try {
                screens.draw(round);
                updateHud(round);
                if (displayFps) {
                    const value = rate.sample(now);
                    if (value !== undefined) setText(fps, value === 0 ? "<1 FPS" : value + " FPS");
                }
                if (round.done) panels();
            } catch (error) {
                failed(error);
            }
        }
    }
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
