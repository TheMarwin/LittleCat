# 🐈 LittleCat — Desktop Pet Cat (Windows Only)

**English** · [فارسی](README.fa.md) · [GitHub](https://github.com/TheMarwin/LittleCat)

> New: 10 languages (English default), "Real cat" mode (lying-down sleep, yarn ball, licking, scratching, playing with cursor, purring), 12 built-in sounds, and single-sound playback for Mechvibes packs with random per-key selection.

A 2D black cat that sits on your desktop, taps its keyboard when you type, pushes its mouse when you move yours, and always watches the cursor.

## Building the exe (once)

```bash
npm install
npm run build
```

Output in the `release/` folder:

- `LittleCat-Setup-1.0.0.exe` ← Installer (recommended; auto-start with Windows works better)
- `LittleCat-Portable-1.0.0.exe` ← Portable version (no installation)

Every `npm run build` automatically bumps the version number (1.0.1, 1.0.2, …); if you don't want the version to change, use `npm run build:keep`.
The app lives only in the tray (hidden icons next to the clock) and has no taskbar button.

Every `npm run build` automatically bumps the version number (1.0.1 ← 1.0.2 ← …) and the exe filename gets that same version; installing a newer version over an older one updates it. To build without bumping the version: `npm run build:keep`.

After installation, you no longer need a build or `npm`; it launches from the Start Menu or desktop shortcut.
(If you don't have Windows: run the ready-made `.github/workflows/build-win.yml` workflow on GitHub.)

## Auto-start with Windows and previous position

Enable **Settings ← System ← Start automatically with Windows**. Each time Windows starts, the cat appears right where you last left it (position is saved when releasing the mouse button; if that monitor is no longer available, it returns to the corner of the screen).
This option only works in the installed/portable build, not in `npm run dev`.

## Development

```bash
npm install
npm run dev
```

## Usage

- **Right-click the tray icon** ← Show/Hide, Settings, Lock, Privacy mode, Quit. Double-click the tray icon = Show/Hide.
- **Drag the cat's body** ← Move. **Click/drag on the head** ← Pet (heart + purr). **Double-click the body** ← Settings.
- **Lock mode**: Clicks pass through the cat and only the small lock button (bottom-right corner of the window) remains active.
- **Monitoring mode**: 20 seconds of inactivity ← cat gets confused; 60 seconds ← lies down and sleeps; any input wakes it up.
- **Real cat mode** (Settings ← Behaviour): Follows the cursor with its eyes, plays with it when the cursor comes close, and when bored plays with a yarn ball / licks itself / scratches the screen before lying down to sleep. A sleeping cat only wakes up with 3 quick clicks on it; petting it makes it purr.
- **Language**: Settings ← System ← Language (English, فارسی, Español, Русский, 中文, العربية, Français, Deutsch, Português, Türkçe).
- Settings: Preset coats + custom coat creation (save/delete), size, opacity, green screen, sound, floating letters, privacy mode.

## Keyboard sounds

- 12 built-in sounds (Creamy/Thock, Blue, Brown, Red switches, Topre, Laptop, IBM buckling spring, Typewriter, Wood, Marble, Bubble, 8-bit beep) in **Settings ← Sound ← Sound type**.
- **Mechvibes packs**: Download a pack from [mechvibes.com/sound-packs](https://mechvibes.com/sound-packs) (e.g., `wallhack-k-001`, `wooting-60he-v2-lekker-tikken`, `aula-f75-max-leobog-reaper-switch-2`, etc.), then click "zip…" or "folder…" in Settings. Only one short sound (up to ~1.2s) plays per press, and "Random sound per click" is enabled. Both Mechvibes formats (v1 and v2 with `definitions`/`timing`) are supported. Packs are copied into the app's data folder and work offline afterwards.
- Each pack has its own license (e.g., CC BY 4.0); respect the creator's attribution.

## Keyboard model, mouse, and chubbiness

- Keyboard: Compact white, Gaming (RGB), Retro (IBM beige), Round keys (typewriter). Mouse: Modern, Gaming, Retro (wired).
- Custom coat replaces the model's color for the keyboard/mouse.
- Cat chubbiness: Four presets + slider.
- The app stays only in the system tray (next to the clock) with no taskbar button. Windows usually hides new icons inside the `^` arrow; drag the icon onto the bar so it's always visible.
- Body chubbiness and face (cheeks) chubbiness are two separate sliders.

## Privacy

- Keys are **never** saved to disk, logged, or sent over the network. Only the current key code is held in memory for the animation and then discarded.
- The app makes no network requests (all non-local requests are blocked in `main`).
- **Privacy mode**: No letters are shown and keys don't light up; the cat taps random keys. Safe for typing passwords.

## Code structure

| File | Role |
|---|---|
| `src/main.ts` | Transparent window, tray, settings, position, auto-launch, network block |
| `src/inputHook.ts` | Global keyboard/mouse hook with `uiohook-napi` |
| `src/preload.ts` | Safe IPC bridge |
| `src/renderer/cat.ts` | Cat (SVG) and all animations |
| `src/renderer/keyboard.ts` | White keyboard and key highlights |
| `src/renderer/input.ts`, `privacy.ts`, `audio.ts`, `particles.ts` | Input, privacy, sound, letters/hearts/Zzz |
| `src/renderer/settings.ts` | Settings window |

If your antivirus warns: Any app that listens to the keyboard globally (like this one) may trigger a warning; the code is completely open-source and has no network access.
