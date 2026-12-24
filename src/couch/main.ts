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
const crew = new Crew();
const keys = new Set<string>();
addEventListener("keydown", (e) => keys.add(e.code));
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
const keyboard = -2;
const previous = new Map<number, number[]>();

function panels() {
    menu.hidden = !!round && !paused && !round.done;
    hud.hidden = !menu.hidden;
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

function launch() {
    const match = new Round(crew.count, Math.floor(Math.random() * 1e8) + 1, crew.cpuCount);
    round = match;
    paused = false;
    hud.dataset.count = String(crew.count);
    hud.innerHTML = match.cars
        .map(
            (_, i) =>
                `<section style="color:${colors[i]}"><header><strong>${match.label(i)}</strong><strong></strong><strong></strong></header><aside></aside><footer><strong></strong><strong>BOOST <meter min="0" max="1"></meter></strong></footer></section>`,
        )
        .join("");
    if (crew.count === 3) {
        hud.insertAdjacentHTML(
            "beforeend",
            '<section class="storm-cam" aria-label="Tornado camera"><span>STORM CAM</span></section>',
        );
    }
    loading = true;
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
function updateHud(r: Round) {
    const left = Math.ceil(duration - r.seconds);
    r.cars.forEach((car, i) => {
        const area = hud.children[i];
        const labels = area.querySelectorAll("strong");
        labels[1].textContent = `TEAM  ${r.total} / ${r.goal}`;
        labels[2].textContent = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
        labels[3].textContent = Math.round(r.distance(i)) + " m   +" + r.rate(i) + "/s";
        area.querySelector("meter")!.value = car.boost;
        const angle = Math.atan2(r.storm.x - car.position.x, car.position.z - r.storm.z) + car.yaw;
        area.querySelector("aside")!.innerHTML =
            car.mode === CarMode.Lifted
                ? "✕  BOOST TO ESCAPE"
                : `<i style="transform:rotate(${angle}rad)">▲</i>`;
    });
    wind.volume = Math.min(0.65, 35 / Math.max(1, ...r.cars.map((_, i) => r.distance(i))));
    motor.playbackRate = 0.85 + Math.max(...r.cars.map((c) => c.velocity.length())) / 25;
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
            0,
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
    if (!loading) {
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
                if (round.done) panels();
            } catch (error) {
                failed(error);
            }
        }
    }
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
