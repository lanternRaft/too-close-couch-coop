import { FrameRate } from "../src/couch/fps";
import { splitViews, orbit } from "../src/couch/camera";
import { expect, it } from "vitest";
import { Crew, controls, Round, duration } from "../src/couch/game";
it("keeps four distinct seats and replaces a disconnected pad", () => {
    const team = new Crew();
    for (const i of [3, 3, 0, 4, 2, 5]) team.join(i);
    expect(team.ids).toEqual([3, 0, 4, 2]);
    team.disconnect(0, true);
    expect(team.missing).toBe(true);
    team.join(6, true);
    expect(team.ids).toEqual([3, 6, 4, 2]);
});
it("maps analog steering, triggers and DualSense buttons", () => {
    const read = (x: number) => controls(x, [1, 0, 1, 0, 1, 0, 0.1, 0.8]);
    expect(read(0.12).steer).toBe(0);
    expect(read(-1)).toMatchObject({ steer: -1, boost: true, drift: true, slamLeft: true, slamRight: false });
    expect(read(1).throttle).toBeCloseTo(0.7);
});
it("advances four independent cars and stops scoring at the bell", () => {
    const round = new Round(4, 42);
    const inputs = [0, 1, 2, 3].map((i) => controls(0, i ? [] : [0, 0, 0, 0, 0, 0, 0, 1]));
    for (let i = 0; i < 60; i++) round.tick(inputs);
    expect(round.cars[0].position.z).toBeLessThan(round.cars[1].position.z);
    expect(round.scores.every((s) => s > 0)).toBe(true);
    for (let i = 60; i < duration * 60; i++) round.tick(inputs);
    expect(round.done).toBe(true);
    const score = round.total;
    round.tick(inputs);
    expect(round.total).toBe(score);
});

it("reserves the bottom right only for the three-driver storm view", () => {
    expect(splitViews(3, 1280, 800)).toEqual([
        [0, 400, 640, 400],
        [640, 400, 640, 400],
        [0, 0, 640, 400],
        [640, 0, 640, 400],
    ]);
    for (const count of [1, 2, 4]) expect(splitViews(count, 1280, 800)).toHaveLength(count);
});
it("orbits relative to the moving funnel and stays outside it", () => {
    const a = orbit(0),
        b = orbit(10);
    expect(b.x).not.toBe(a.x);
    for (let t = 0; t <= duration; t++) {
        const { x, y, z } = orbit(t);
        expect(Math.hypot(x, z)).toBeGreaterThan(90);
        expect(y).toBeGreaterThan(10);
    }
});

it("feeds the original view with all cars, a single local driver and a shared funnel", async () => {
    const { sync } = await import("../src/couch/sync");
    const { shown } = await import("../src/views/scene");
    const round = new Round(3, 101);
    const paint = [3, 9, 8, 7];
    sync(round, 2, paint);
    expect(shown.cars).toHaveLength(3);
    expect(shown.mine).toBe(shown.cars[2]);
    expect(shown.mine?.paint).toBe(paint[2]);
    for (let i = 0; i < 90; i++) {
        round.tick(round.cars.map(() => controls(0.3, [0, 0, 0, 0, 0, 0, 0, 1])));
        sync(round, 2, paint);
    }
    expect(shown.storm).toEqual(round.storm);
    expect(shown.mine!.position.distanceTo(round.cars[2].position)).toBeLessThan(0.2);
    expect(shown.mine!.wheelTurn).toBeGreaterThan(0);
    expect(shown.mine!.rotation.length()).toBeCloseTo(1);
    sync(round, 3, paint);
    expect(shown.mine).toBeUndefined();
    expect(shown.cars).toHaveLength(3);
});

it("fits CPUs around people without treating them as disconnected controllers", () => {
    const team = new Crew();
    for (let i = 0; i < 5; i++) team.adjustCPUs(1);
    expect(team.cpuCount).toBe(4);
    team.join(2);
    expect(team.count).toBe(4);
    expect(team.cpuCount).toBe(3);
    team.disconnect(2, true);
    expect(team.missing).toBe(true);
    team.join(1, true);
    expect(team.ids).toEqual([1]);
    expect(team.cpuCount).toBe(3);
    for (let i = 0; i < 4; i++) team.adjustCPUs(-1);
    expect(team.count).toBe(1);
});

it("lets four CPUs chase the storm for a full match without controllers", () => {
    const round = new Round(4, 42, 4);
    while (!round.done) round.tick([]);
    expect(round.scores.every((score) => score > 4500)).toBe(true);
    expect(round.cars.every((car) => Number.isFinite(car.position.x + car.position.z))).toBe(true);
    expect(round.goal).toBe(18000);
});

it("leaves human input untouched and keeps the storm cam at three seats", () => {
    const round = new Round(3, 17, 2);
    const input = [controls(0, [])];
    for (let i = 0; i < 60; i++) round.tick(input);
    expect(round.cars[0].position.z).toBeGreaterThan(round.cars[1].position.z);
    expect(round.label(0)).toBe("P1");
    expect(round.label(1)).toBe("CPU 2");
    expect(splitViews(round.cars.length, 1280, 800)).toHaveLength(4);
});

it("counts complete split-screen frames using wall time and restarts after a pause", () => {
    const fps = new FrameRate();
    expect(fps.sample(0)).toBeUndefined();
    expect(fps.sample(250)).toBeUndefined();
    expect(fps.sample(500)).toBe(4);
    fps.reset();
    expect(fps.sample(10000)).toBeUndefined();
    for (let i = 1; i < 30; i++) fps.sample(10000 + i * 1000 / 60);
    expect(fps.sample(10500)).toBe(60);
});
