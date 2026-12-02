# FIVE NIGHTS AT JETT'S — Horror Edition

**Published by Jett's Studios** · Play in browser: **https://gostudios-real.github.io/Five-Nights-At-Jetts/** · Source: https://github.com/GoStudios-Real/Five-Nights-At-Jetts

> The GitHub Pages build is a static demo — live Groq AI is not available there (no backend). The Windows exe and `npm start` provide full live AI with the server-side key.

A free-roam 3D horror game. You are the night guard; walk the facility, watch the cameras, lock doors, and survive until 6 AM. Four animatronic robots — Jett, Jack, Willow and Rhys — hunt you. Getting caught triggers a 3D jumpscare and restarts the night.

**"YOUR FRIENDLY ROBOT IS ALWAYS HERE TO HELP... OR IS HE?"**

## Run

```bash
npm install
npm start
```

Open **http://localhost:3000**. Live Groq AI powers the robot personalities; the key is server-side in `.env`.

## Controls

| Input | Action |
|---|---|
| `WASD` / left stick | Move |
| Mouse / right stick | Look |
| Click view | Mouse look |
| `Shift` / RUN button | Sprint |
| `E` / A button / touch E | Interact with doors and camera workstations |
| `T` | 3D-styled security terminal |
| `M` | 3D camera map — click a room to view that feed |
| `Esc` / B | Leave camera / pause |
| On-screen joystick | Move — always visible; drag the left thumb pad, drag the right pad to look, use E/RUN buttons |
| `F` | Toggle flashlight |

Gamepad works via the standard Gamepad API (left stick move, right stick look, A interact, B exit camera).

## What changed from the old build

- **Free-roam first-person 3D** — walk the facility instead of sitting in one spot.
- **Doors you operate by walking up** — open and close them with E; lock them to stop robots.
- **Camera workstations and camera feeds** in the 3D world, plus a camera map.
- **3D jumpscares** — an animated animatronic face rendered in Three.js appears when a robot catches you, then the night resets to the office.
- **3D animated main menu** with moving robot animatronics and dramatic red/cyan lighting.
- **Story and Talk-to-Robots panels removed** to make room for movement.
- **Touch and gamepad support**, fluid responsive layout for any screen, and a UI-size setting.
- **Darker, scarier presentation** — heavy fog, flickering lights, grain, vignette, and aggressive robot pursuit.
- **Wall collision** — you and the robots stay inside the facility and pass only through proper doorways.
- **Working camera workstations** — mounted inside rooms, each shows a bright, clear feed of its room; camera mode eases the fog for visibility. Press `F` to toggle your flashlight.

## Controls & sound

WASD movement uses clean forward/strafe axes with smooth acceleration and a joystick dead zone, so both keyboard and touch movement feel natural. Horror audio is procedural: heartbeat when a robot is near, metallic footsteps, whispers, camera static, and a heavy death stinger. The Windows exe includes a custom robot-head app icon.

## Cutscenes & slower nights

Each night opens with a **3D cinematic cutscene** — a slowly moving camera over the animatronic silhouettes with narrative captions and character dialogue. Skip it with the button. Nights are now much longer (165–225 seconds) so you have time to explore, watch cameras, and manage power. Robots stay out in the facility and only start hunting the office when hostility builds.

If **power reaches zero**, the lights die, blackout captions play ("They know the power is gone"), and a robot rushes you for a 3D jumpscare — then the night restarts.

## Windows .exe

### Native game window (recommended — no browser, no localhost)

**`dist\FiveNightsAtJetts-Native\FiveNightsAtJetts.exe`** — double-click it and the game opens in its **own window** titled "Five Nights at Jett's — Horror Edition". There is no browser, no visible localhost address, and no CMD/console window. Internally it runs a hidden server on a random local port and renders the game in an embedded WebView2 control.

**Important:** keep all four files together in that folder — `FiveNightsAtJetts.exe`, `jett-server.exe`, `jett.ico`, `WebView2Loader.dll`, plus the `FiveNightsAtJetts.exe.WebView2` folder. Copy the whole `FiveNightsAtJetts-Native` folder anywhere and run the exe from there. The .NET runtime is bundled inside the exe (147 MB), so no Node or .NET install is needed. If a file is missing, the game shows a clear error dialog instead of silently failing.

Rebuild with:

```powershell
.\build\build-native.ps1
```

Verified: clicking the exe opens a real game window, the internal API reports live mode with all four robots, and the server has no visible window. Requires the WebView2 runtime (already installed on Windows 11/modern Windows 10).

### Silent browser launcher (alternative)

`dist\FiveNightsAtJetts\FiveNightsAtJetts.exe` starts a hidden server and opens the game in your default browser. Rebuild with `.\build\build-silent.ps1`.

### Launcher (alternative)

`.\build\build-exe.ps1` produces `dist\FiveNightsAtJetts.exe`, a small launcher that requires Node.js and the `dist\server`, `dist\public` and `dist\.env` folders alongside it.

## Android APK

The Android SDK and Java are installed, but Gradle is not. To build an APK:

1. Install [Capacitor CLI](https://capacitorjs.com/) globally: `npm i -g @capacitor/cli`.
2. `npm i @capacitor/core @capacitor/android` and `npx cap init "Five Nights at Jett's" com.jetts.horror --web-dir public`.
3. `npx cap add android && npx cap sync`.
4. Install Gradle (e.g. via `choco install gradle`) or use Android Studio's bundled Gradle.
5. `cd android && gradle assembleDebug`; the APK appears in `android/app/build/outputs/apk/debug/`.

Note: an APK cannot contain a local Node server. For Android, deploy the Express API to a host and point the app at its URL.

## API security

`GROQ_API_KEY` stays in `.env` on the server. Chat/speech proxy through Express with per-session rate limits; the key is never in browser code.
