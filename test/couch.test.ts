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
