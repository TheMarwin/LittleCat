# 🐈 LittleCat — a desktop cat for Windows

[English] · [فارسی](README.fa.md)

> New in 1.7.0: a stretchy cat you can carry around (the keyboard and mouse hop after it), walks and a butterfly chase, friendlier talk, a Home tab, milestones, a first-run welcome, backup & restore and an offline download check. The Cat Room of 1.5.0 was removed. See [CHANGELOG.md](CHANGELOG.md) for earlier versions.

A 2D black cat that sits on your desktop. When you type, it taps on its keyboard; when you move the mouse, it moves its own mouse; and it always looks at your cursor.

**Windows only · Electron + TypeScript · MIT license**

## Screenshots

![Behaviours](docs/images/behaviors.png)
![Coats](docs/images/coats.png)
![Keyboards and mice](docs/images/styles.png)
![Headphones, popcorn and an angry cat](docs/images/reactions.png)

## Build the exe (only once)

```bash
npm install
npm run build
```

Output goes to the `release/` folder:

- `LittleCat-Setup-<version>.exe` ← installer (recommended; auto-start with Windows works best with it)
- `LittleCat-Portable-<version>.exe` ← portable version, no installation

`npm run build` uses the version in `package.json`. If that version has already been released (a `v<version>` git tag exists), it raises the patch number automatically (1.0.2 → 1.0.3). It also adds the git commits since the last release to `CHANGELOG.md`. To build without any version change, use `npm run build:keep`.

The app lives only in the tray (the hidden icons next to the clock) and has no taskbar button.

After installing, you no longer need to build or run `npm`; launch it from the Start menu or a desktop shortcut.
(No Windows? Run the ready-made `.github/workflows/build-win.yml` workflow on GitHub.)

## Start with Windows and remember the position

Turn on **Settings → System → Start with Windows**. The cat appears again where you last left it after every Windows start. The position is saved when you release the mouse button; if that monitor no longer exists, the cat returns to a corner of the screen.
This option works only in the installed/portable version, not in `npm run dev`.

## Development

```bash
npm install
npm run dev
```

## Usage

- **Right-click the tray icon**: show/hide, settings, lock, privacy mode, quit. Double-click the tray icon to show/hide.
- **Drag the cat** to move it: the part you hold stays under the cursor while the rest of the body stretches and swings; the keyboard and mouse stay behind and hop after it when you drop it. **Click/rub the head** to pet it (hearts + purring); pull the head or tail far to lift it by that. **Double-click the body** to open settings.
- **Lock mode**: clicks pass through the cat and only the small lock button (bottom-right corner of the window) stays active.
- **Monitoring mode**: after 20 seconds of inactivity the cat gets confused; after 60 seconds it lies down and sleeps; any input wakes it up.
- **Real-cat mode** (Settings → Behaviour): it follows the cursor with its eyes and plays with it when the cursor comes close. When it gets bored, it plays with a yarn ball, licks itself or scratches the screen, then lies down and sleeps. A sleeping cat wakes up only after 3 quick clicks on it; petting it makes it purr.
  - **When does it fall asleep?** You choose: after the mouse hasn't moved for *X* minutes, and/or after you haven't played with it for *Y* minutes (the cursor coming close counts as playing). Set a value to 0 to turn that rule off; with both at 0 the cat never falls asleep on its own. Defaults: 5 and 10 minutes.
  - **Keyboard sound**: a switch decides whether the click sounds keep playing in this mode.
- **Auto-detect activity** (Settings → Auto-detect activity): when a video plays the cat eats popcorn; when music plays (any app or website) it wears headphones and bobs its head. Music and video can be switched off separately, or turn the whole feature off to keep only Monitoring / Real-cat. Uses Windows' media session list (Windows 10 1809+); only "music" or "video" is read, never titles, and nothing is sent anywhere.
- **Cat voice** (Settings → Cat voice): it meows now and then, purrs by itself sometimes, and gets angry (yowl, hiss, growl) if you **grab its tail**. Choose the meow sound and how often, or import your own wav/mp3/ogg files (max 12, 2 MB each). Can be switched off.
- **Focus timer** (Settings → Focus & timers, or the tray menu): Pomodoro cycles and quick timers (5–60 min or custom), pause/resume/skip, countdown next to the cat, chime and notification at the end of each phase, and local statistics (today, 7 days, streak). Do Not Disturb and quiet hours silence notifications and chimes. Stored only on your PC.
- **Walk and butterfly** (Settings → Cat look, or "Go chase a butterfly" in the tray / Quick Actions): now and then the cat walks around its spot, stalks a butterfly and pounces. In typing mode only while your hands rest; it hurries back when you type or bring the cursor close. Off / Rarely / Sometimes / Often.
- **Seasons**: optional snow, leaves, petals or fireflies around the cat; automatic, fixed or off.
- **Home tab & milestones** (Settings → Home): mood, energy, today's focus, next reminder, days together and optional milestones. Set your name and the cat uses it in greetings.
- **Backup & restore** (Settings → General): settings, coats, characters, reminders and milestones in one file (imported sound files not included).
- **Check a download** (Settings → General): paste the release's `SHA256SUMS.txt` and pick the installer; the comparison happens offline.
- **Character Studio** (Settings → Cat appearance): hats, glasses, scarf/bow tie/collar, clothes and an accessory colour on top of the coat colours; save looks as characters, rename/delete them, export/import them as `.json` files, restore the default look. Optional festive extras in season.
- **System integration** (Settings → General): stays quiet or hides while a full-screen app/game/presentation runs, lower frame rate on battery, rests while the screen is locked, welcomes you back after a long break, keeps the cat visible when monitors change, reloads itself after a crash and keeps a local error log.
- **Reminders & break reminders** (Settings → Reminders, Quick Actions): one-time, daily or weekly reminders with a bubble and a silent notification; missed ones fire once on the next start. Optional break reminders use only the Windows idle time (never keystrokes), pause during focus and respect Do Not Disturb. Reminders are stored locally in `reminders.json`.
- **Quick Actions panel** (tray icon click or right-click on the cat): focus and timers, new reminder, Do Not Disturb, Privacy mode, Lock interactions, Settings, hide/show, exit.
- **Petting & moods**: the cat smiles when happy, tilts its head when curious, melts after long petting, and an annoyed cat pulls away with a hiss.
- **Personality** (Settings → Companion): Lazy, Playful, Curious, Professional or Chaotic changes what the cat does on its own (Real-cat mode: yarn, licking, scratching, yawning, stretching, looking around), together with its mood, energy and the time of day. It works quietly during focus and celebrates when you finish a session.
- **Language**: Settings → System → Language (English, فارسی, Español, Русский, 中文, العربية, Français, Deutsch, Português, Türkçe).
- Settings: ready-made coats + custom coats (save/delete), size, opacity, green screen, sound, floating letters, privacy mode.

## Keyboard sounds

- 12 built-in sounds (creamy thock, blue/brown/red switches, Topre, laptop, buckling spring, typewriter, wood, marble, bubble pop, 8-bit blip) under **Settings → Sound → Sound**.
- **Mechvibes packs**: download a pack from [mechvibes.com/sound-packs](https://mechvibes.com/sound-packs) (for example wallhack-k-001, wooting-60he-v2-lekker-tikken, aula-f75-max-leobog-reaper-switch-2, …), then click **zip…** or **folder…** in Settings. Each key press plays a single short sound (at most about 1.2 seconds). With **Random sound for each key press** turned on, the sound is picked at random per press. Both Mechvibes formats are supported (v1, and v2 with `definitions`/`timing`). Packs are copied into the app's data folder and work offline afterwards.
- Each pack has its own license (for example CC BY 4.0). Please credit the pack's author.

## Keyboard, mouse and chubbiness

- Keyboards: compact white, gaming (RGB), retro (beige IBM), round keys (typewriter). Mice: modern, gaming, retro (wired).
- A custom coat's keyboard and mouse colours replace the model's colours.
- Chubbiness: four presets plus sliders.
- The body and face (cheeks) chubbiness are two separate sliders.

## Privacy

- Every optional feature is listed with what it looks at, and can be switched off: Settings → General → Features & privacy.
- The walk uses only the cursor position near the cat. Milestones count pets, walks, lifts, focus sessions and days, never typing. Your name and these counters stay in the local settings file.
- A backup file contains your name, reminders and settings: keep it like any personal file.
- **Global input monitoring** can be switched off (Settings → Privacy); focus features do not need it.
- System integration reads only OS states (power source, session lock, the Windows "busy/presentation" flag, idle seconds). The error log is local, capped, and never holds keystrokes.
- Reminders are stored only in `reminders.json` on your PC; break reminders read only the OS idle time, never what you type.
- Focus statistics contain only start times and durations, stored locally in `activity.json`.
- Key presses are **never** saved to disk, logged or sent over the network. Only the current key code is kept in memory for the animation, then discarded.
- The app makes no network requests at all (every non-local request is blocked in the main process).
- **Privacy mode**: no letters are shown and the keys don't light up; the cat taps random keys. It's safe for typing passwords.

## Code structure

| File | Purpose |
|---|---|
| `src/main.ts` | transparent window, tray, settings, position, auto-launch, network lockdown |
| `src/mediaWatcher.ts`, `src/meows.ts` | media detection (PowerShell + Windows media sessions), custom meow files |
| `src/core/` | pure, tested logic: event bus, scheduler, focus engine, statistics, notification policy, companion, settings migration, IPC validation |
| `src/core/stretch.ts`, `src/renderer/heldPose.ts` | the stretchy carry: spring physics and the bendable drawing |
| `src/core/roam.ts`, `src/renderer/roam.*`, `sidecat.ts`, `src/playWindows.ts` | walk, gait, butterfly, and the small helper windows |
| `src/playerData.ts`, `src/core/achievements.ts`, `backup.ts`, `verify.ts`, `modules.ts` | milestones, backup, download check, optional-feature list |
| `src/core/character.ts`, `src/renderer/accessories.ts` | Character Studio: validation, file format, seasonal logic, accessory drawings |
| `src/systemService.ts`, `src/fullscreenWatcher.ts`, `src/crashRecovery.ts`, `src/core/display.ts`, `src/core/system.ts`, `src/core/crashGuard.ts` | system integration, multi-monitor, crash recovery |
| `src/reminderService.ts`, `src/core/reminders.ts`, `src/core/breaks.ts` | reminders and idle-time break tracking |
| `src/renderer/quick.*` | Quick Actions panel |
| `src/focusService.ts` | focus engine + notifications on the Electron side |
| `src/inputHook.ts` | global keyboard/mouse hook with uiohook-napi |
| `src/preload.ts` | secure IPC bridge |
| `src/renderer/cat.ts` | the cat (SVG) and all of its animations |
| `src/renderer/keyboard.ts` | the keyboard and key lighting |
| `src/renderer/input.ts`, `privacy.ts`, `audio.ts`, `particles.ts` | input, privacy, sound, letters/hearts/Zzz |
| `src/renderer/settings.ts` | the settings window |
| `src/shared/i18n.ts` | all UI translations |

If clicks on the cat ever stop working, the app notices (a click lands on the cat but never reaches the window), repairs the window's input state and still handles that click. The global keyboard/mouse hook is also refreshed every 30 seconds.

If your antivirus warns: any app that listens to the keyboard globally (like this one) may trigger a warning. The code is fully open and makes no network requests.

## License

[MIT](LICENSE)
