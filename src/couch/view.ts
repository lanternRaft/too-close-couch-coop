import { splitViews, orbit } from "./camera";
import * as T from "three";
import plain from "../views/car/model/plain.bin?url";
import { loadPlain, loadModel } from "../views/car/carModel";
import pickup from "../views/car/model/pickup.bin?url";
import wheel from "../views/car/model/wheel.bin?url";
import { axleFront, axleRear, wheelTrack, tireRadius } from "../views/car/carShape";
import { landEdge, readHeight, roadSpacing } from "../world/land";
import { liftRadius } from "../car/drive";
import type { Round } from "./game";
export const colors = ["#ffb326", "#4ce5f9", "#ff6586", "#a6fa66"];

function landscape() {
    const mesh = new T.PlaneGeometry(landEdge * 2, landEdge * 2, 240, 240).rotateX(-Math.PI / 2);
    const p = mesh.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, readHeight(p.getX(i), p.getZ(i)));
    mesh.computeVertexNormals();
    const map = document.createElement("canvas");
    map.width = map.height = 1024;
    const c = map.getContext("2d")!;
    const unit = 1024 / roadSpacing;
    c.scale(unit, unit);
    for (let x = 0; x < 220; x += 55)
        for (let y = 0; y < 220; y += 110) {
            c.fillStyle = ["#87844d", "#94754c", "#b69b58", "#708154"][(x / 55 + (3 * y) / 110) % 4];
            c.fillRect(x, y, 55, 110);
            c.fillStyle = "#30251638";
            for (let row = 0; row < 55; row += 2) c.fillRect(x + row, y, 0.45, 110);
        }
    for (let i = 0; i < 40000; i++) {
        c.fillStyle = i % 2 ? "#26180033" : "#fff3c433";
        c.fillRect(Math.random() * 220, Math.random() * 220, 0.6, 0.3);
    }
    for (let i = 0; i < 2; i++) {
        c.fillStyle = "#c5b389";
        c.fillRect(103, 0, 14, 220);
        c.fillStyle = "#494950";
        c.fillRect(104.8, 0, 10.4, 220);
        c.fillStyle = "#fff4cc";
        for (let y = 0; y < 220; y += 10) c.fillRect(109.87, y, 0.26, 4);
        c.translate(220, 0);
        c.rotate(Math.PI / 2);
    }
    const texture = new T.CanvasTexture(map);
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.setScalar((landEdge * 2) / roadSpacing);
    texture.offset.setScalar(0.5 - landEdge / roadSpacing);
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 4;
    return new T.Mesh(mesh, new T.MeshLambertMaterial({ map: texture }));
}

function tornado() {
    const group = new T.Group();
    const shape = new T.CylinderGeometry(1, 1, 135, 72, 60, true);
    const p = shape.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const h = (p.getY(i) + 67.5) / 135;
        const angle = Math.atan2(p.getX(i), p.getZ(i));
        const r =
            13 +
            73 * h * h +
            4 * Math.exp(-h * 32) +
            Math.sin(angle * 5 + h * 22) * 1.6 +
            Math.sin(angle * 13 + h * 50) * 0.7;
        p.setXYZ(i, r * Math.sin(angle) + h * 8, h * 135 - 5, r * Math.cos(angle));
    }
    shape.computeVertexNormals();
    const funnel = new T.Mesh(
        shape,
        new T.MeshStandardMaterial({ color: 0x474354, side: T.DoubleSide, flatShading: true }),
    );
    group.add(funnel);
    const debris = new T.InstancedMesh(
        new T.BoxGeometry(),
        new T.MeshLambertMaterial({ color: 0x8a715f }),
        900,
    );
    const particle = new T.Object3D();
    for (let i = 0; i < debris.count; i++) {
        const y = Math.random() ** 3 * 65,
            r = 16 + Math.random() * 12 + y * y * 0.004;
        const a = i * 2.4;
        particle.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        particle.rotation.set(0.25, -a, 0.4);
        particle.scale.set(0.15 + Math.random() * 0.55, 0.18, Math.random() * 3);
        particle.updateMatrix();
        debris.setMatrixAt(i, particle.matrix);
    }
    group.add(debris);
    const ring = new T.Mesh(
        new T.RingGeometry(liftRadius - 0.45, liftRadius, 100),
        new T.MeshBasicMaterial({ color: 0xff5522, side: T.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 1;
    group.add(ring);
    return group;
}

async function trucks() {
    const [body, tire, reduce] = await Promise.all([loadModel(pickup), loadModel(wheel), loadPlain(plain)]);
    const skin = reduce("pickup", "skin.near", body.meshes.skin);
    const parts = reduce("pickup", "far.near", body.meshes.far);
    const glass = reduce("pickup", "glass.near", body.meshes.glass);
    const rim = reduce("wheel", "far.near", tire.meshes.far);
    for (const geo of [skin, parts, glass, rim]) {
        geo.instanceCount = 1;
        geo.setAttribute("color", geo.attributes.tone);
    }
    const trim = new T.MeshLambertMaterial({ vertexColors: true });
    return colors.map((color) => {
        const truck = new T.Group();
        truck.add(
            new T.Mesh(skin, new T.MeshPhongMaterial({ color })),
            new T.Mesh(parts, trim),
            new T.Mesh(glass, new T.MeshPhongMaterial({ color: 0x203041 })),
        );
        for (const side of [-1, 1])
            for (const z of [axleFront, axleRear]) {
                const w = new T.Mesh(rim, trim);
                w.position.set(side * wheelTrack, tireRadius, z);
                w.scale.set(side * 0.9, 0.9, 0.9);
                truck.add(w);
            }
        const shadow = new T.Mesh(
            new T.PlaneGeometry(2.15, 4.6),
            new T.MeshBasicMaterial({ color: 0x131020, transparent: true, opacity: 0.48 }),
        );
        shadow.rotation.x = -Math.PI / 2;
        return { truck, shadow };
    });
}

export async function makeView() {
    const renderer = new T.WebGLRenderer({ antialias: false });
    document.body.prepend(renderer.domElement);
    const scene = new T.Scene();
    scene.background = new T.Color(0xf7cc91);
    scene.fog = new T.FogExp2(0xe7b481, 0.005);
    const sun = new T.DirectionalLight(0xffe4ba, 2.7);
    sun.position.set(-40, 25, 20);
    const vortex = tornado();
    const fleet = await trucks();
    scene.add(sun, new T.HemisphereLight(0xdceaff, 0xe2b18c, 1.75), landscape(), vortex);
    for (const { truck, shadow } of fleet) scene.add(truck, shadow);
    const sky = new T.Mesh(
        new T.SphereGeometry(1250, 32, 16),
        new T.ShaderMaterial({
            side: T.BackSide,
            vertexShader:
                "varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
            fragmentShader: `varying vec3 dir;
 void main(){
 vec3 ray=normalize(dir-cameraPosition);
 vec2 p=ray.xz/max(.03,ray.y);
 float cloud=sin(p.x+sin(p.y*2.))+sin(p.y*1.5+sin(p.x*3.));
 vec3 c=mix(vec3(.88,.51,.24),vec3(.055,.058,.095),smoothstep(.0,.42,ray.y+cloud*.038));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
        }),
    );
    scene.add(sky);
    const camera = new T.PerspectiveCamera(60, 1, 0.15, 2600);
    renderer.setScissorTest(true);
    return (round: Round) => {
        const n = round.cars.length;
        const scale = Math.min(1, 1280 / innerWidth, 800 / innerHeight);
        const width = 2 * Math.floor((innerWidth * scale) / 2),
            height = 2 * Math.floor((innerHeight * scale) / 2);
        if (renderer.domElement.width !== width || renderer.domElement.height !== height)
            renderer.setSize(width, height, false);
        const { x, z } = round.storm;
        vortex.position.set(x, readHeight(x, z), z);
        vortex.rotation.y = round.seconds * 1.7;
        fleet.forEach(({ truck, shadow }, i) => {
            const car = round.cars[i];
            truck.visible = shadow.visible = !!car;
            if (!car) return;
            truck.position.copy(car.position);
            truck.rotation.y = car.yaw;
            shadow.position.set(
                car.position.x,
                readHeight(car.position.x, car.position.z) + 0.12,
                car.position.z,
            );
            shadow.rotation.z = car.yaw;
        });
        splitViews(n, width, height).forEach(([left, bottom, w, h], i) => {
            renderer.setViewport(left, bottom, w, h);
            renderer.setScissor(left, bottom, w, h);
            camera.aspect = w / h;
            const driver = round.cars[i];
            if (driver) {
                const { position: p, yaw } = driver;
                camera.fov = camera.aspect > 2 ? 51 : 62;
                const dx = Math.sin(yaw),
                    dz = Math.cos(yaw);
                camera.position.set(p.x + dx * 8, p.y + 4.25, p.z + dz * 8);
                camera.lookAt(p.x - dx * 8, p.y + 0.85, p.z - dz * 8);
            } else {
                const offset = orbit(round.seconds);
                camera.fov = 62;
                camera.position.set(x + offset.x, vortex.position.y + offset.y, z + offset.z);
                camera.lookAt(x, vortex.position.y + 43, z);
            }
            camera.updateProjectionMatrix();
            renderer.render(scene, camera);
        });
    };
}
