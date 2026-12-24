import { profileFor, ratioFor } from "./profiles";
import { setStormDetail } from "../views/storm/atmosphere";
import { stage, type Part } from "../views/stage";
import type { Trial } from "./measure";
import { sync } from "./sync";
import { shown } from "../views/scene";
import {
    AgXToneMapping,
    PCFShadowMap,
    PerspectiveCamera,
    RenderPipeline,
    Scene,
    WebGPURenderer,
} from "three/webgpu";
import { pass, saturation, screenUV, vec4 } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { readHeight } from "../world/land";
import { stepChase } from "../views/camera/chase";
import { carsReady } from "../views/car/carsView";
import { scansReady } from "../views/land/scans";
import { high } from "../views/detail";
import { sight } from "../views/sight";
import { stormLook } from "../views/stormLook";
import { buildScene, configureScene, drawScene } from "../views/stormScene";
import { stepWarm } from "../views/warm";
import { orbit } from "./camera";
import type { Round } from "./game";

// Each pane owns a chase rig, temporal sky buffers, shadow map and particles.
// The only simulation runs in the parent window.
export async function createPane() {
    const renderer = new WebGPURenderer({ antialias: true });
    await renderer.init();
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.toneMapping = AgXToneMapping;
    renderer.toneMappingExposure = stormLook.exposure;
    renderer.setPixelRatio(devicePixelRatio);
    document.body.style.margin = "0";
    document.body.append(renderer.domElement);
    const scene = buildScene(false);
    scene.enter();
    configureScene(scene, high);
    await Promise.all([carsReady, ...scansReady]);
    const world = new Scene();
    world.add(scene.root);
    const camera = new PerspectiveCamera(62, 1, 0.2, 7000);
    sight.camera = camera;
    const pipeline = new RenderPipeline(renderer);
    const image = pass(world, camera).getTextureNode();
    const { grading, vignette, bloom: glow } = stormLook;
    const lit = image.rgb.add(bloom(image, glow.intensity, 0.4, glow.threshold).rgb);
    const graded = saturation(lit, 1 + grading.saturation)
        .sub(0.5)
        .mul(1 + grading.contrast)
        .add(0.5);
    const corners = screenUV.sub(0.5).length().smoothstep(vignette.offset, 0.72);
    pipeline.outputNode = vec4(graded.mul(corners.mul(vignette.darkness).oneMinus()), 1);
    let width = 0,
        height = 0;
    let current = high;
    function draw(round: Round, seat: number, paint: number[], trial?: Trial, performanceMode = false) {
        // A benchmark always starts from High, independent of the gameplay setting.
        const mode = trial ?? (performanceMode ? "performance" : undefined);
        const level = profileFor(mode);
        if (level !== current) {
            setStormDetail(level.storm);
            scene.land.setFine(level.hasFineGround);
            current = level;
        }
        const ratio = ratioFor(mode, devicePixelRatio);
        if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
        if (width !== innerWidth || height !== innerHeight) {
            width = innerWidth;
            height = innerHeight;
            renderer.setSize(width, height);
            camera.aspect = width / height;
            camera.updateProjectionMatrix();
        }
        sync(round, seat, paint);
        stepWarm(true);
        // Reuse the same camera throughout the comparison.
        if (!trial && shown.mine) stepChase(camera, shown.delta);
        else if (!trial) {
            const { x, z } = shown.storm;
            const y = readHeight(x, z);
            const offset = orbit(round.seconds);
            camera.position.set(x + offset.x, y + offset.y, z + offset.z);
            camera.lookAt(x, y + 43, z);
            camera.updateProjectionMatrix();
            camera.updateMatrixWorld();
        }
        stage.isSkyOff = trial === "storm" || trial === "volume";
        scene.storm.veil.visible = trial !== "veil";
        stage.isGrassOff = trial === "grass";
        scene.sun.shadow.autoUpdate = trial !== "shadows";
        drawScene(scene, level, camera, renderer, { width, height });

        // Some effects manage visibility themselves. Restore their state after the draw.
        const hidden = trial && stage.parts?.[trial as Part]?.filter((part) => part.visible);
        hidden?.forEach((part) => (part.visible = false));
        try {
            if (trial === "post") renderer.render(world, camera);
            else pipeline.render();
        } finally {
            hidden?.forEach((part) => (part.visible = true));
        }
    }
    function describe() {
        const backend = renderer.backend as unknown as {
            isWebGPUBackend?: boolean;
            device?: { adapterInfo?: { vendor?: string; architecture?: string; description?: string } };
        };
        const info = backend.device?.adapterInfo;
        const adapter = [info?.vendor, info?.architecture, info?.description].filter(Boolean).join(" ");
        const { width, height } = renderer.domElement;
        const scale = Math.min(renderer.getPixelRatio(), current.skyRatio) * current.sky;
        const volume = Math.max(8, Math.round(innerWidth * scale)) + " × " + Math.max(8, Math.round(innerHeight * scale));
        return [backend.isWebGPUBackend ? "WebGPU" : "WebGL 2", adapter, width + " × " + height + " px", "storm " + volume + " px", current.storm.join("/") + " steps"].filter(Boolean).join(" · ");
    }
    return { draw, describe };
}
