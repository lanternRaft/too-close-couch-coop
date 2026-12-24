import { expect, it } from "vitest";
import { selectLitter } from "../src/views/land/litter";

it("keeps the correct shapes near the funnel and on scars across tile seams", () => {
    const seeds = new Float32Array([
        0, 0, 0, 0.5,       // wraps to x=88, near the funnel
        0.5, 0, 0, 0.8,     // x=44, on torn ground
        0.5, 0.5, 0, 0.1,   // outside the circular patch
        0.625, 0, 0, 0.2,   // x=55, on intact ground
        0, 0, 0, 0.9,       // omitted by the detail setting
    ]);
    const lumps = new Float32Array(seeds.length);
    const straw = new Float32Array(seeds.length);
    const result = selectLitter(seeds, 4, lumps, straw, 44, { x: 69, y: 0 }, { x: 96, y: 0 }, (x) => x === 44);
    expect(result).toEqual([1, 1]);
    expect(lumps.slice(0, 4)).toEqual(seeds.slice(0, 4));
    expect(straw.slice(0, 4)).toEqual(seeds.slice(4, 8));
});

it("draws separate dirt and straw ranges and keeps shadows at full detail", async () => {
    const { createClods } = await import("../src/views/land/dirt");
    const { PerspectiveCamera } = await import("three/webgpu");
    const camera = new PerspectiveCamera();
    camera.position.z = 28;
    camera.updateMatrixWorld();
    const litter = createClods();
    litter.setShare(1);
    litter.update(camera);
    const meshes = litter.object.children as import("three").Mesh<import("three").InstancedBufferGeometry>[];
    expect(meshes.map(m => m.geometry.drawRange)).toEqual([
        { start: 0, count: 240 },
        { start: 240, count: 108 },
    ]);
    for (const mesh of meshes) {
        expect(mesh.castShadow && mesh.receiveShadow).toBe(true);
        expect(mesh.geometry.instanceCount).toBeGreaterThan(0);
        expect(mesh.geometry.instanceCount).toBeLessThan(9600);
    }
    litter.setShare(0);
    litter.update(camera);
    expect(meshes.map(m => m.geometry.instanceCount)).toEqual([0, 0]);
});
