# Changelog

All notable changes to LittleCat are listed here. Each `## [x.y.z]` section becomes the description of the matching GitHub Release.

How it works: `npm run build` (and `build:keep`) adds an automatic section for the current version from the git commits since the last tag, unless you already wrote that section by hand. Put notes for unreleased work under `## [Unreleased]` and they are moved into the next version.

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
