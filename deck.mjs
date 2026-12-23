import { build } from "vite";
import { copyFile, chmod } from "node:fs/promises";
const outDir = "dist/deck";
await build({
    configFile: false,
    publicDir: false,
    build: {
        outDir,
        emptyOutDir: true,
        lib: { entry: "src/couch/main.ts", name: "TooClose", formats: ["iife"], fileName: () => "game.js" },
    },
});
await copyFile("src/couch/index.html", outDir + "/index.html");
await copyFile("store/capture.jpg", outDir + "/cover.jpg");
await copyFile("LICENSE", outDir + "/LICENSE");
await copyFile("node_modules/three/LICENSE", outDir + "/THREE-LICENSE");
await copyFile("SteamDeck.sh", outDir + "/SteamDeck.sh");
await chmod(outDir + "/SteamDeck.sh", 0o755);
await copyFile("DECK.md", outDir + "/DECK.md");
