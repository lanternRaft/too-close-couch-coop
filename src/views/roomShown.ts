import {
    readEach,
    readGameSeconds,
    readLocalPlayer,
    readControlled,
    type Entity,
    type World,
} from "@spawnite/engine/core";
import { CarTrait, drawnCars } from "../car/car";
import { readStormClock } from "../car/cars";
import { score } from "../round/leader";
import { findRound, Line, readPaid, RoundTrait } from "../round/roundRecord";
import { readStorm } from "../storm/path";
import { shown, makeShown, placeCar, finishRoomFrame, type ShownCar } from "./scene";

const table = new Map<Entity, ShownCar>();
let tableOf: World | undefined;

export function stepShown(world: World, delta: number) {
    const seconds = Math.min(delta, 0.1);
    shown.frame++;
    shown.delta = seconds;
    shown.frameMs += (delta * 1000 - shown.frameMs) * 0.05;
    const target = readGameSeconds(world);
    shown.clock += seconds;
    const behind = target - shown.clock;
    if (Math.abs(behind) > 0.25) shown.clock = target;
    else shown.clock += behind * Math.min(1, seconds * 4);
    const now = shown.clock;
    const round = findRound(world)?.get(RoundTrait);
    shown.stormClock = readStormClock(round, now);
    if (round) {
        shown.seed = round.seed;
        shown.phase = round.phase;
        shown.isLined = round.line !== Line.Off;
        shown.phaseAge = now - round.phaseAt;
        shown.leader = round.leader;
        shown.winner = round.winner;
    }
    const paid = round ? readPaid(round) : [];
    const clock = Math.max(0, shown.stormClock);
    readStorm(shown.seed, clock, shown.storm);
    const player = readLocalPlayer(world);
    const [mine] = player ? readControlled(world, player, CarTrait) : [];
    shown.cars.length = 0;
    shown.mine = undefined;
    //  Another room's cars go by the same names.
    if (world !== tableOf) table.clear();
    tableOf = world;
    readEach(world, drawnCars, ([car, standing, horn], entity) => {
        let view = table.get(entity);
        if (!view) {
            view = makeShown(entity);
            table.set(entity, view);
        }
        view.seenFrame = shown.frame;
        view.struckAge += seconds;
        view.position.x -= view.joinedX;
        view.position.z -= view.joinedZ;
        view.joinedX = view.joinedZ = 0;
        view.seat = standing.seat;
        view.name = standing.name;
        view.paint = standing.paint;
        view.honkedAt = horn.honkedAt;
        view.honkAge = now - horn.honkedAt;
        view.isHornHeld = horn.hornOffAt < horn.honkedAt;
        view.told = standing.points;
        view.share = score.shares[paid.indexOf(standing.seat)] ?? 0;
        view.throws = standing.throws;
        view.isMine = entity === mine;
        placeCar(view, car, seconds);
    });
    for (const [entity, view] of table) if (view.seenFrame !== shown.frame) table.delete(entity);
    finishRoomFrame(seconds);
}
