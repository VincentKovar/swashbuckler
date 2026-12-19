# Working notes

## Run it

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:5173.

## Done so far (as of 2026-12-19)

- Local setup (Vite, Tailwind) around the Playground export.
- Fixed: difficulty switching mid-bout, Phase II carrying to the title screen, rally surviving an early block, score lost on "Select Opponent", manual missing two bosses.
- Different minimum attack speeds per difficulty; attack prompts fade by difficulty.
- Progress saved in the browser.
- Public builds skip the fake leaderboard and Playground SDK.
- Seven-lesson tutorial, including Breath.
- Rapier bell and hilt fixed; arm replaced with a gauntlet.

## To revisit

- Difficulty and attack signals: right for now.
- Impact of Breath in real bouts: do players come close to running out, and is the 75% riposte bonus noticeable?
- Blocky player hand (see IMPROVEMENTS.md, "Known art issues").
- Other ideas: practice mode, settings and reduced motion, title logo and boss portraits.

## Before publishing the game

- Confirm the right to use the three Google Playground music tracks (Aldric, Vane, Lafcadio), or replace them.
- Play the public build once; it has only been built, not played.

## Not yet tested

Touch controls, sound, the plasma sword with the new gauntlet, tutorial retry and pause-menu restart, and the Phase II and rally fixes.

## Type check

`npx tsc --noEmit` reports 11 `BufferAttribute` errors. They do not stop the build.
