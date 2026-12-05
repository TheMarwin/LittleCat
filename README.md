# 🐈 LittleCat — a desktop pet cat for Windows

[English](README.md) · [فارسی](README.fa.md)

A 2D black cat that sits behind a keyboard on your desktop. It types along with you, pushes its mouse when you move yours, follows your cursor with its eyes, and — if you want — behaves like a real cat.

**Windows only · Electron + TypeScript · MIT license · no network access**

<p align="center"><img src="docs/images/hero.png" alt="LittleCat typing" width="420"></p>

## Features

- **Two behaviours** (Settings → Behaviour)
  - *Monitoring*: the cat types and clicks along with your real keyboard and mouse.
  - *Real cat*: follows the cursor with its eyes, plays with the cursor when it comes close, gets bored (yarn ball, licking itself, scratching the screen) and falls asleep **lying down**. A sleeping cat only wakes after 3 quick clicks on it; petting its head makes it purr.
- **Looks**: 6 coat presets + custom coats, size/opacity, body and face chubbiness, 4 keyboard styles (compact, gaming RGB, retro IBM, round keys), 3 mouse styles, green-screen mode.
- **Sound**: 12 built-in synthesised keyboard sounds (creamy thock, blue/brown/red switches, Topre, laptop, buckling spring, typewriter, wood, marble, bubble pop, 8-bit) and a **Mechvibes importer** (v1 and v2 packs, zip or folder). Each key press plays a single short sound, randomly chosen per key.
- **10 languages**: English (default), فارسی, Español, Русский, 中文, العربية, Français, Deutsch, Português, Türkçe.
- **Tray-only app**: no taskbar button, optional start with Windows, remembers its position, lock mode (clicks pass through the cat).
- **Privacy first**: keystrokes are never stored, logged or sent anywhere; only the current key code lives in memory for the animation. The app blocks all non-local network requests. *Privacy mode* hides letters and taps random keys, so it is safe while typing passwords.

## Screenshots

![Behaviours](docs/images/behaviors.png)
![Coats](docs/images/coats.png)
![Keyboards and mice](docs/images/styles.png)

## Build the exe

```bash
npm install
npm run build        # bumps the patch version, then builds the installer + portable exe into release/
npm run build:keep   # same, without bumping the version
```

Development: `npm run dev`. Prebuilt executables are attached to each [release](https://github.com/TheMarwin/LittleCat/releases) when a `v*` tag is pushed (see `.github/workflows/build-win.yml`).

## Usage

- Right-click the tray icon: show/hide, settings, lock, privacy mode, quit.
- Drag the cat's body to move it; click or drag over the head to pet it; double-click the body for settings.
- Sound packs: download a pack from [mechvibes.com/sound-packs](https://mechvibes.com/sound-packs) and import it with *Settings → Sound → zip… / folder…*. Each pack keeps its own license (often CC BY) — credit the author.

## Adding a language

Edit `src/shared/i18n.ts`: add the language to `LANGS` and a dictionary with every key (TypeScript checks that none is missing).

## Antivirus note

Any app that listens to the keyboard globally can trigger antivirus warnings. The source is open and the app has no network access.

## License

[MIT](LICENSE)
