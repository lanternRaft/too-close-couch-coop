# Too Close • Storm Crew

With three drivers, the lower-right screen becomes a live cinematic view of the tornado. A fourth driver gets that screen when you start a four-player round.

An offline split-screen edition for one to four drivers. Everyone contributes to the same target. Drive within 92 metres of the tornado to earn 50 points per second on the ground. Get within 36 m for double points or 28 m for triple. Inside 22 m the storm grabs your truck. Hold boost to escape. Combine 4,500 points per player over three minutes to win. The arrow points toward the storm. Teammates can pass through each other.

High uses the full display resolution by default. Click Graphics in the lobby or pause menu to switch to Performance. This caps the canvas at one pixel per CSS pixel and lowers storm resolution and sample counts. The game remembers your choice when browser storage is available. Keep storm.js alongside game.js and index.html. The first chase loads the storm shaders for each view.

Toggle **Display FPS** from the lobby or pause menu with Triangle, Y or F. The counter measures complete split-screen frames and updates every half second. To compare performance, start a four-CPU run at the same resolution and wait for the shaders to finish loading.

## Performance diagnostics

Press P or click Diagnostics in the lobby. An empty lobby tests one driver. Add CPUs first for split screen, or press P during a chase to pause and test the current view. Run all compares each change with High at a fixed camera, including separate storm and terrain tests and the Performance preset. It repeats High at the end so you can spot timing drift. Leave the tab visible and avoid resizing it. Click an individual row to repeat a measurement. Close to return to the menu with your chosen graphics preset.

Copy report includes browser and GPU details, screen and canvas sizes, renderer, FPS and frame times. Paste it manually to share. The measurements include display and browser pacing, so a refresh-rate limit can hide small improvements.

## CPU drivers

In the lobby press R1 (keyboard E) to add a CPU or L1 (Q) to remove one. Up to four drivers share the screen. A person joining a full lobby takes a CPU seat. Press Options or Enter with only CPUs in the lobby to watch a hands-free run. Cross or left Shift joins a CPU lobby as a human. Pause and return to the lobby to change the lineup.

CPUs use the same graphics, physics and scoring as people. Each makes six steering decisions per simulation second. For four chase cameras, add four CPUs before joining, or join and add three. Three drivers always give you the storm camera.

## Install on Steam Deck

1. In Desktop Mode, install Google Chrome or Chromium from Discover. Extract the entire game folder under Downloads or Games in your home folder. No Node installation or room server is needed.
2. Right-click SteamDeck.sh in Dolphin, open Properties → Permissions and enable execution if needed. Add the script to Steam as a non-Steam game. Keep Proton off. If Steam does not list shell scripts, select All Files or add /usr/bin/bash and put the quoted absolute path to SteamDeck.sh in Launch Options.
3. In Gaming Mode, pair each DualSense in Settings → Bluetooth. Hold Create and PS together until the lights flash, then choose Wireless Controller. USB works too. Use the Gamepad layout in Steam Input for each player. The built-in Deck controls can take a seat.
4. Launch the game and press Cross on each controller in seat order. Press Options on a joined controller to start. To quit use Steam → Exit game.

The launcher starts Chromium in kiosk mode with a separate profile and grants the browser access to input devices, udev and the game directory for that launch. You can also open index.html directly in a WebGPU or WebGL 2 browser. If a controller doesn't appear, press a face button with the window focused and verify Steam sees a separate gamepad for each player. If four external controllers are connected, put them ahead of the Deck controls in Steam's Reorder Controllers menu.

| Action | DualSense | Deck | Keyboard |
|---|---|---|---|
| Join | Cross | A | Enter |
| Display FPS (menu) | Triangle | Y | F |
| Start, pause, resume, rematch | Options | Menu | Enter |
| Leave seat, return to lobby from pause or results | Circle | B | Esc |
| Accelerate, brake or reverse | R2, L2 | R2, L2 | W, S |
| Steer | Left stick | Left stick | A, D |
| Boost, escape | Cross | A | Left Shift |
| Drift | Square | X | Space |
| Side slam | L1, R1 | L1, R1 | Q, E |

Disconnecting pauses the chase. Press Cross on a free pad to reclaim the first missing seat, then Options to resume. To change the number of drivers, return to the lobby.
