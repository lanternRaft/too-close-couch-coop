import type { Entity } from "@spawnite/engine/core";
import { RoundPhase } from "../round/pace";
import { makeShown, placeCar, shown, stepPoints } from "../views/scene";
import type { Round } from "./game";

export function sync(round: Round, seat: number, paint: number[]) {
    const now = round.seconds;
    const fresh = shown.seed !== round.seed || shown.frame === 0 || now < shown.clock;
    const seconds = fresh ? 1 / 60 : Math.min(0.1, Math.max(0.001, now - shown.clock));
    if (fresh) shown.cars = round.cars.map((_, i) => makeShown((i + 1) as Entity));
    shown.delta = seconds;
    shown.frame++;
    shown.clock = shown.stormClock = shown.phaseAge = now;
    shown.seed = round.seed;
    shown.phase = RoundPhase.Storm;
    Object.assign(shown.storm, round.storm);
    const cars = shown.cars;
    shown.cars = [];
    shown.mine = undefined;
    shown.leader = -1;
    let closest = Infinity;
    round.cars.forEach((car, i) => {
        const view = cars[i];
        view.seat = i;
        view.name = round.label(i);
        view.paint = paint[i];
        view.isMine = i === seat;
        view.told = round.scores[i];
        view.share = round.rate(i) ? 1 : 0;
        view.seenFrame = shown.frame;
        placeCar(view, car, seconds);
        if (view.share && view.distance < closest) {
            closest = view.distance;
            shown.leader = i;
        }
    });
    stepPoints(seconds);
}
