import { expect, it } from "vitest";
import { createStorm } from "../src/views/storm/stormView";
import { createLand } from "../src/views/land/landView";
import type { Mesh, MeshBasicNodeMaterial } from "three/webgpu";

it("shades opaque objects before the terrain, then fills only uncovered sky", () => {
    const land = createLand(false);
    const storm = createStorm(false);
    const sky = storm.object.getObjectByName("storm sky") as Mesh<any, MeshBasicNodeMaterial>;
    expect(sky.material.depthTest).toBe(true);
    expect(sky.material.depthWrite).toBe(false);
    for (const sheet of land.object.children) {
        expect(sheet.renderOrder).toBeGreaterThan(0);
        expect(sheet.renderOrder).toBeLessThan(sky.renderOrder);
    }
    const front = storm.object.getObjectByName("storm front") as Mesh<any, MeshBasicNodeMaterial>;
    expect(front.material.maskNode).toBeTruthy();
});

it("keeps High native and isolates render changes between measurements", async () => {
    const { profileFor, ratioFor } = await import("../src/couch/profiles");
    const { high } = await import("../src/views/detail");
    expect(profileFor("baseline")).toBe(high);
    expect(profileFor("funnel").storm).toEqual([0, 20]);
    expect(profileFor("ceiling").storm).toEqual([60, 0]);
    expect(profileFor("groundDetail").hasFineGround).toBe(false);
    expect(profileFor("performance").sky).toBeLessThan(high.sky);
    expect(ratioFor("performance", 2)).toBe(1);
    expect(ratioFor("half", 1)).toBe(0.5);
    expect(ratioFor("repeat", 2)).toBe(2);
    expect(profileFor("repeat").storm).toEqual([60, 20]);
    expect(profileFor(undefined)).toBe(high);
});
