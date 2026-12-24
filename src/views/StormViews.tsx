import { stepShown } from "./roomShown";
import { useFrame, useThree } from "@react-three/fiber";
import { useLoading, useSettings, useWorld } from "@spawnite/engine";
import { useEffect, useMemo, useRef } from "react";
import { stepChase } from "./camera/chase";
import { listenToMouse } from "./camera/look";
import { sight } from "./sight";
import { stage } from "./stage";
import "./devPilot";
import { readIsDriving, shown } from "./scene";
import { createChaseSound } from "./sound/chaseSound";
import { useLevel } from "./useLevel";
import { stepWarm } from "./warm";
import type { PerspectiveCamera, WebGPURenderer } from "three/webgpu";
import { buildScene, configureScene, drawScene } from "./stormScene";

/** Everything the page draws of the chase, stepped once a frame in one
 *  order: the cars and the storm at one clock, the camera on them, then the
 *  sky's picture for that camera. */
export function StormViews() {
    const world = useWorld();
    const { gl, camera, size } = useThree();
    const drawn = useLevel();
    const { isBare } = drawn;
    //  Each kind of scene is kept once it was made, so going back to a level shows at once.
    const kept = useMemo(() => new Map<boolean, ReturnType<typeof buildScene>>(), []);
    const scene = useMemo(() => {
        const made = kept.get(isBare) ?? buildScene(isBare);
        kept.set(isBare, made);
        made.enter();
        return made;
    }, [kept, isBare]);
    useEffect(() => {
        configureScene(scene, drawn);
    }, [drawn, scene]);
    const soundRef = useRef<ReturnType<typeof createChaseSound>>(undefined);
    useEffect(() => {
        soundRef.current = createChaseSound();
        return () => {
            soundRef.current?.dispose();
            soundRef.current = undefined;
            for (const { land, cars } of kept.values()) [land, cars].forEach((each) => each.dispose());
            kept.clear();
        };
    }, [kept]);
    useEffect(() => listenToMouse(readIsDriving, () => ({ speed: useSettings.getState().mouseSensitivity, isInverted: useSettings.getState().invertLook })), []);
    useFrame((_, delta) => {
        const view = camera as PerspectiveCamera;
        sight.camera = view;
        stepShown(world, delta);
        stage.place?.(world, gl);
        stepWarm(useLoading.getState().shadersCompiled);
        stepChase(view, shown.delta);
        drawScene(scene, drawn, view, gl as unknown as WebGPURenderer, size, soundRef.current);
    });
    return <primitive object={scene.root} />;
}
