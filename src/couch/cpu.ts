import { CarMode, type CarState, type Controls } from "../car/drive";
import type { StormMoment } from "../storm/path";

// Follow a point behind the storm, offset to either side so the views differ.
// One constant-time decision per CPU every ten physics ticks. No world queries.
export function steerCPU(car: CarState, storm: StormMoment, seat: number, input: Controls) {
    const dx = storm.x - car.position.x;
    const dz = storm.z - car.position.z;
    const speed = Math.max(1, Math.hypot(storm.vx, storm.vz));
    const back = 30 + (seat >> 1) * 10;
    const side = (seat % 2 ? 1 : -1) * (9 + (seat >> 1) * 6);
    const x = storm.vx + 0.65 * (dx - (back * storm.vx + side * storm.vz) / speed);
    const z = storm.vz + 0.65 * (dz - (back * storm.vz - side * storm.vx) / speed);
    const sin = Math.sin(car.yaw),
        cos = Math.cos(car.yaw);
    const angle = Math.atan2(x * cos - z * sin, -x * sin - z * cos);
    const forward = -car.velocity.x * sin - car.velocity.z * cos;
    const target = Math.max(10, Math.hypot(x, z));
    input.steer = Math.max(-1, Math.min(1, angle * 1.65));
    input.throttle = forward < target ? 1 : forward > target + 3 ? -1 : 0;
    input.drift = Math.abs(angle) > 1;
    input.boost = car.mode === CarMode.Lifted || (dx * dx + dz * dz > 70 * 70 && Math.abs(angle) < 0.35);
}
