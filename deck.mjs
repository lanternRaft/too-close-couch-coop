import { build } from "vite";
import { copyFile, chmod } from "node:fs/promises";
const outDir = "dist/deck";
for (const [entry, name] of [
    ["main", "game"],
    ["pane", "storm"],
])
    await build({
        mode: "deck",
        configFile: false,
        publicDir: false,
        build: {
            outDir,
            emptyOutDir: entry === "main",
            lib: {
                entry: `src/couch/${entry}.ts`,
                name: "TooClose",
                formats: ["iife"],
                fileName: () => name + ".js",
            },
        },
    });
await copyFile("src/couch/index.html", outDir + "/index.html");
await copyFile("store/capture.jpg", outDir + "/cover.jpg");
await copyFile("LICENSE", outDir + "/LICENSE");
await copyFile("node_modules/three/LICENSE", outDir + "/THREE-LICENSE");
await copyFile("SteamDeck.sh", outDir + "/SteamDeck.sh");
await chmod(outDir + "/SteamDeck.sh", 0o755);
await copyFile("DECK.md", outDir + "/DECK.md");
