# Changelog

All notable changes to LittleCat are listed here. Each `## [x.y.z]` section becomes the description of the matching GitHub Release.

How it works: `npm run build` (and `build:keep`) adds an automatic section for the current version from the git commits since the last tag, unless you already wrote that section by hand. Put notes for unreleased work under `## [Unreleased]` and they are moved into the next version.

## [1.7.0] - 2026-12-27

This release contains everything planned for 1.6 and 1.7.

### Removed
- **Cat Room** (added in 1.5.0): the separate window, its tray and Quick Actions entries and its settings are gone. Seasonal particles stay (Settings → Cat look → Season).

### Added
- **Stretchy cat**: drag the cat and the part you hold stays under the cursor while the rest of the body hangs, swings and springs back, with its own coat and accessories. Pull the head or the tail far enough to lift it by that.
- **Keyboard and mouse follow**: they stay behind while the cat is carried, then hop along an arc to where you drop it.
- **Walk and butterfly**: now and then the cat gets up, walks around its spot, stalks a butterfly, pounces and comes back. In typing mode only while your hands rest; it hurries home when you type or bring the cursor close. Off / Rarely / Sometimes / Often, plus "Go chase a butterfly" in the tray, Quick Actions and Settings.
- **Friendlier talk** in all 10 languages: casual wording, several variants per situation, greetings that fit the time of day, a little small talk, and your name if you set one.
- **Home tab**: the cat's mood and energy, today's focus time, next reminder, days together.
- **Milestones** (optional, never punishing): counts pets, walks, lifts, focus sessions and days.
- **First-run welcome** (language, your name, mode, walks). Not shown when upgrading.
- **Features & privacy** list: every optional feature, what it looks at, and its switch.
- **Backup & restore** of settings, coats, characters, reminders and milestones.
- **Check a download**: compare an installer with the release's SHA256SUMS.txt, fully offline. Releases now include that file.

### Fixed
- Spell checking is switched off so Chromium can never try to download a dictionary.

### Changed
- Settings schema version 5; existing settings are kept.
- 88 unit tests.

## [1.5.0] - 2026-12-26

### Added
- **Cat Room**: a separate window (tray menu, Quick Actions, or Settings → Cat Room & seasons) where your cat, with its colours and accessories, lives among furniture.
  - Bed, food bowl, toys (yarn ball and toy mouse), window, rug, plant, shelf and floor lamp; each can be turned off.
  - The cat walks to furniture and uses it: naps in the bed, eats from the bowl, plays with the yarn, looks outside, stretches on the rug. Click furniture (or the buttons on top) to send it, stroke its head to pet it, drag its body and drop it next to something. It can also wander on its own (naps more at night); this can be turned off.
  - Six themes: Cozy, Forest, Cyberpunk, Retro, Minimal, Night sky.
  - The room only reacts to the mouse inside its own window.
- **Seasons** (automatic by calendar, northern hemisphere; or a fixed season; or off): snow, autumn leaves, spring petals, summer butterflies/fireflies outside the window, plus small decorations (lights in winter, flowers in spring, a drink in summer, leaves on the floor in autumn). Day and night sky follow the clock.
- Optional seasonal particles around the desktop cat (off by default).
- 7 new unit tests (room logic and seasons): 76 in total.
- Settings schema version 4 (new keys come from the defaults; nothing is lost).

## [1.4.0] - 2026-12-19

### Fixed
- **The cat could not be moved after a long idle time** (it blinked out and back in, double-click still opened Settings). Causes and fixes:
  - When Windows did not deliver the click to the cat window, the self-repair path only handled petting and double-click and never started dragging. It now starts the drag itself (the move is driven by the cursor position in the main process and ends on the global mouse-up), so moving works even if the window missed the click.
  - The "blink" was the repair hiding and re-showing the window on the second failed click. That is now a last resort (3 failed repairs within 12 s, at most every 30 s) and is written to the log.
  - Windows' native occlusion detection and background throttling are switched off for the cat window, which prevents the overlay from being treated as covered and going stale.
  - A watchdog reloads the cat window if its renderer stops sending a heartbeat for 15 s.
  - A drag can no longer get stuck when the global input hook is off or a mouse-up is lost (explicit drag-stop and a 2-minute safety limit).

### Added
- **Character Studio** (Settings → Cat appearance):
  - Accessories drawn on the cat: 5 hats (party, beanie, crown, Santa, bow), 3 glasses (round, sunglasses, hearts), 3 neck items (scarf, bow tie, collar with bell), 3 clothes (T-shirt, stripes, hoodie) and one accessory colour. Fur, belly, eye, nose, ear and key colours were already available in the colour creator and the presets.
  - **Saved characters**: save the whole look (colours, accessories, keyboard and mouse style) under a name, apply, rename, delete (up to 12).
  - **Export / import** of a character as a small `.json` file with validation (format marker, size limit, only `#rrggbb` colours, unknown values fall back to defaults, markup stripped from names).
  - **Restore default look** button (saved characters are kept).
  - **Festive extras** (can be turned off): a Santa hat from Dec 20 to Jan 3 and a winter scarf from December to February, only in slots you left empty.
  - Accessories are drawn in the sitting pose and hidden while the cat lies down; a hat steps aside while the headphones are shown.
- Settings from the renderer are validated before saving (colours, accessory names, character list).
- 5 new unit tests for character validation, file format and seasonal logic (69 in total).

## [1.3.0] - 2026-12-18

### Changed
- **Settings window redesigned again**: two panes. The tab list is on the left, the settings of the chosen tab on the right (also for Persian/Arabic). The 16 old sections are grouped into 6 tabs: Cat appearance (coat presets, custom colours, size, chubbiness, keyboard & mouse), Behaviour & companion, Focus & statistics, Reminders & notifications, Sound & voice, General & privacy. The last tab is remembered. The language selector stays in the top bar.

### Fixed
- **Quick Actions panel** (right-click on the cat / tray click): it could be covered by the cat window and was cut off at the bottom without a scrollbar. It now sits above the cat, fits the screen height and scrolls.

### Added
- **Full-screen awareness** (Settings → General → System integration): when a full-screen app, game or presentation runs, the cat can do nothing, stay quiet (no sounds, chimes or notifications) or hide itself and come back afterwards. Uses Windows' own "busy / presentation" state; nothing on screen is read.
- **Battery saver**: on battery power the cat animates at about 30 fps and polls the cursor less often. While the Windows session is locked the cat stops animating and is muted.
- **Idle / active events** from the OS idle time (never keystrokes); optional welcome-back bubble after a break of 30 minutes or more.
- **Multi-monitor**: if a monitor is unplugged or the layout/scaling changes, the cat moves to the nearest monitor; it returns to its own monitor when it is connected again. Dropping the cat on an invisible spot is corrected.
- **Crash recovery**: a crashed or frozen cat / settings / quick window is reloaded automatically (at most 3 times per minute), unexpected exits are noticed on the next start, and everything is written to a local, size-capped error log (`logs/littlecat.log`, never keystrokes) with an "Open log folder" button.
- 16 new unit tests (display placement, system effects, idle tracking, crash guard): 64 in total.
- Settings schema version 3 (new keys come from the defaults; nothing is lost).

## [1.2.0] - 2026-12-16

### Changed
- **Settings window redesigned**: sections are now an accordion (click a header to open it, one section open at a time, remembered between visits), every section has its own icon and a header above its settings. The language selector moved to a top bar, always visible. Works right-to-left for Persian and Arabic.

### Added
- **Reminders** (Settings → Reminders, Quick Actions): one-time, daily or weekly reminders with a speech bubble and a silent desktop notification. Reminders missed while the PC was off or asleep fire once on the next start, marked as missed. Stored only on this PC (`reminders.json`). Daily/weekly times follow the wall clock across daylight-saving changes.
- **Smart break reminders** (off by default): after a configurable time of continuous activity (10-180 min) the cat suggests a break. It uses only the Windows idle time, never keystrokes; it is paused during focus sessions, respects Do Not Disturb and quiet hours, resets after a real break and can be snoozed.
- **Quick Actions panel**: click the tray icon or right-click the cat. Start/pause/stop focus, quick timers, add a reminder, see upcoming ones, snooze or finish an alert, toggle Do Not Disturb / Privacy mode / Lock interactions, open Settings, hide the cat or quit. (Double-click on the tray icon still shows/hides the cat.)
- **More petting reactions and facial expressions**: a smile when happy, excited or playful; wider eyes when excited; a curious head tilt; an occasional playful tongue; after long petting the cat melts (leans in, more hearts, says so). An annoyed cat pulls away after a short while with a hiss.
- Unit tests for reminders, break tracking and reminder IPC validation (48 total).

## [1.1.0] - 2026-12-14

### Added
- **Focus timer** (Settings → Focus & timers, tray menu): Pomodoro cycles (focus / short break / long break, configurable lengths and sessions before the long break), start / pause / resume / stop / skip / restart, automatic or manual transition between phases, a chime, and a countdown shown next to the cat. A running session survives an app restart, and the timer stays exact through Windows sleep because it is based on timestamps.
- **Quick timer**: 5 / 10 / 15 / 25 / 30 / 60 minutes or a custom duration, from Settings or the tray menu.
- **Statistics**: today, last 7 days (bar chart), completed and interrupted sessions, average session, day streak. Stored only on this PC (`activity.json`); "Clear history" button.
- **Notifications**: desktop notification when a phase ends, with quiet hours, Do Not Disturb (also in the tray), per-category switches and cooldowns. Notifications are silent and never take focus.
- **Companion engine**: mood (happy, sleepy, curious, playful, relaxed, annoyed, excited) and energy that change gradually, 5 personalities (Lazy, Playful, Curious, Professional, Chaotic) that really change which activities the cat chooses and how often, time-of-day behaviour (can be switched off), anti-repeat and cooldowns. During focus the cat works quietly; it celebrates when a session is completed.
- **New cat activities** (Real-cat mode): yawning, stretching, looking around (besides yarn, licking, scratching).
- **Speech bubbles** (switchable): short localized messages, never more than one per 90 s except timer messages.
- **Global keyboard & mouse monitoring switch** (Settings → Privacy): turn it off and the cat stops reacting to typing/clicks; timers and everything else keep working.
- Core architecture: typed event bus, central timestamp-based scheduler (handles sleep/resume), validated IPC for focus commands.
- Settings are now versioned (`schemaVersion`): automatic migration, a backup of the config is made at every launch (`config.backup.json`), a corrupted config is set aside and defaults are restored. Existing settings and custom coats are kept.
- 37 unit tests (`npm test`).

### Not included yet
- Cat room, accessories/character studio, achievements, seasonal events, onboarding, reminders and an update mechanism are planned for later releases.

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
