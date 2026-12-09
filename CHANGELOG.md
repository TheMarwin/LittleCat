# Changelog

All notable changes to LittleCat are listed here. Each `## [x.y.z]` section becomes the description of the matching GitHub Release.

How it works: `npm run build` (and `build:keep`) adds an automatic section for the current version from the git commits since the last tag, unless you already wrote that section by hand. Put notes for unreleased work under `## [Unreleased]` and they are moved into the next version.

## [1.0.4] - 2026-12-10

### Added
- **Auto-detect activity** (Settings → Auto-detect activity, on by default, can be switched off): while a video or movie plays (YouTube, Netflix, VLC, …) the cat puts a popcorn bucket beside the keyboard and eats from it; while music plays (Spotify, YouTube Music, SoundCloud, any browser tab, …) it puts on headphones, bobs its head and music notes float up. Music and video can be turned on or off separately, and Settings shows what is detected right now. With the option off you keep only Monitoring and Real-cat modes. Windows 10 (1809) or newer; the cat only learns "music" or "video", never the title.
- **Cat voice** (Settings → Cat voice, can be switched off): the cat meows now and then, sometimes purrs on its own, and in Real-cat mode may meow when you click it. 6 built-in meow sounds (Classic, Kitten, Deep, Sleepy, Trill, Demanding), a "How often" setting and a Play button.
- **Import your own meows**: add up to 12 wav / mp3 / ogg files (2 MB each); a random one is played.
- **Grab the tail**: the cat yowls, hisses, growls, flattens its ears, frowns and shows an anger mark until you let go.

### Notes
- Meow sounds are synthesized (no recordings are bundled). Import real cat recordings if you prefer them.

## [1.0.3] - 2026-12-08

### Added
- Real-cat mode: choose when the cat falls asleep — after the mouse hasn't moved for X minutes and/or after you haven't played with it for Y minutes (0 = off, defaults 5 and 10). Previously it fell asleep after 90 seconds.
- Real-cat mode: a switch to keep or mute the keyboard click sounds.

### Fixed
- Clicks on the cat could stop working after a few minutes in Monitoring mode (petting, dragging, double-click for settings did nothing until a restart). The app now detects a click that lands on the cat but never reaches the window, repairs the window's input state and still handles the click. Drag/pet states can no longer stay stuck.
- The global keyboard/mouse hook is refreshed every 30 seconds, so typing is picked up again if Windows silently drops the hook.

## [1.0.2] - 2026-12-05

### Added
- Language selector (Settings → System → Language): English (default), فارسی, Español, Русский, 中文, العربية, Français, Deutsch, Português, Türkçe. Right-to-left layout for Persian and Arabic.
- "Real cat" behaviour mode: the cat lies down to sleep, wakes only after 3 quick clicks, purrs when petted, plays with a yarn ball, licks itself, scratches the screen, plays with your cursor, and otherwise follows the cursor with its eyes.
- 6 new keyboard sounds: Topre, laptop scissor switch, buckling spring (IBM), wooden tick, marble/crystal, 8-bit blip (12 built-in sounds in total).
- "Random sound for each key press" option for imported Mechvibes packs.
- GitHub link at the bottom of Settings.

### Fixed
- Imported Mechvibes sounds no longer stack several samples per key press; each press plays one short sound (capped at about 1.2 s, with a fade-out).
- The cat could stop responding to clicks and right-clicks after running for a while (until restarted). Hover detection no longer depends on forwarded mouse events, and the click-through state is re-applied regularly.

### Changed
- Settings and tray menu are fully translated; all UI text lives in `src/shared/i18n.ts`.

## [1.0.1] - internal build

- Earlier build: 2D cat with eye tracking, key and mouse reactions, coats, sizes, sound profiles, Mechvibes import, tray-only operation and auto-start.
