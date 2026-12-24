import { steerCPU } from "./cpu";
import { restControls, CarMode, makeCarState, stepCar, windRadius, type Controls } from "../car/drive";
import { makeStormMoment, readStorm } from "../storm/path";
import { readPace, stormSeconds } from "../round/pace";
export const duration = stormSeconds;
export class Crew {
    ids: number[] = [];
    cpuCount = 0;
    get count() {
        return this.ids.length + this.cpuCount;
    }
    adjustCPUs(change: number) {
        this.cpuCount = Math.min(4 - this.ids.length, Math.max(0, this.cpuCount + change));
    }
    get missing() {
        return this.ids.includes(-1);
    }
    join(id: number, inRound = false) {
        if (this.ids.includes(id)) return;
        if (inRound) {
            if (this.missing) this.ids[this.ids.indexOf(-1)] = id;
        } else if (this.ids.length < 4) {
            this.ids.push(id);
            this.adjustCPUs(0);
        }
    }
    disconnect(id: number, inRound: boolean) {
        const index = this.ids.indexOf(id);
        if (index < 0) return;
        if (inRound) this.ids[index] = -1;
        else this.ids.splice(index, 1);
    }
}
export function controls(x: number, b: number[]): Controls {
    const steer = (Math.sign(x) * Math.max(0, Math.abs(x) - 0.16)) / 0.84;
    return {
        steer,
        throttle: (b[7] ?? 0) - (b[6] ?? 0),
        boost: b[0] > 0.5,
        drift: b[2] > 0.5,
        slamLeft: b[4] > 0.5,
        slamRight: b[5] > 0.5,
    };
}
export class Round {
    cars;
    scores;
    storm = makeStormMoment();
    frames = 0;
    goal;
    private readonly cpuInputs;
    private readonly humans: number;
    label(seat: number) {
        return seat < this.humans ? "P" + (seat + 1) : "CPU " + (seat + 1);
    }
    constructor(
        count: number,
        readonly seed: number,
        cpuCount = 0,
    ) {
        this.humans = count - cpuCount;
        this.cpuInputs = Array.from({ length: cpuCount }, () => ({ ...restControls }));
        this.cars = Array.from({ length: count }, (_, i) => makeCarState((i - (count - 1) / 2) * 4, 12, 0));
        this.scores = this.cars.map(() => 0);
        this.goal = count * 4500;
        readStorm(seed, 0, this.storm);
    }
    get seconds() {
        return this.frames / 60;
    }
    get done() {
        return this.frames >= duration * 60;
    }
    get total() {
        return Math.floor(this.scores.reduce((a, b) => a + b, 0));
    }
    distance(i: number) {
        const { x, z } = this.cars[i].position;
        return Math.hypot(x - this.storm.x, z - this.storm.z);
    }
    rate(i: number) {
        const d = this.distance(i);
        return this.cars[i].mode === CarMode.Ground && d <= windRadius ? readPace(d) : 0;
    }
    tick(inputs: Controls[]) {
        if (this.done) return;
        this.frames++;
        const now = this.seconds;
        readStorm(this.seed, now, this.storm);
        // Teammates can pass through one another. A slam is an evasive move.
        this.cars.forEach((car, i) => {
            let input = inputs[i];
            if (i >= this.humans) {
                input = this.cpuInputs[i - this.humans];
                if ((this.frames - 1) % 10 === 0) steerCPU(car, this.storm, i, input);
            }
            stepCar(car, input, { now, seed: this.seed, stormSeconds: now, isHeld: false }, 1 / 60);
            this.scores[i] += this.rate(i) / 60;
        });
    }
}
