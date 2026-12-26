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
- Bout 1 art upgrade (2026-12-23): resculpted Sir Aldric, courtyard, rapier and glove, with Poly Haven textures. The glove and sword also appear in the other bouts.
- Bout 2 art upgrade (2026-12-25): new Duchess Isolde and Moonlit Alley. Tone mapping, light balance and automatic quality now cover all six arenas.
- Bout 3 art upgrade (2026-12-25): new Captain Vane and Pirate Ship Deck, with its own light balance for each time of day. No new downloads.
- Bout 4 art upgrade (2026-12-26): new Professor Lafcadio and Gothic Library, with its own light balance for each time of day. No new downloads. After the first review: shorter neck, head 10% larger (`HEAD_SIZE` and `HEAD_DROP`, inside the unmoved head joint), and the old spinning star globe brought back on the right-hand table. Approved.
- Bout 5 art upgrade (2026-12-26): new Warden Kael and Icy Caverns, with its own light balance for each time of day. No new downloads. Approved, including a later fix for flickering rune lines on the stones.
- Bout 6 art upgrade (2026-12-26): new Cmdr. Kyron and Orbital Bridge, with its own light balance for each time of day, a bigger Phase II display, and a new gold plasma rapier for the player. No new downloads. Approved. The old rivals' files, `HighPolyOpponents.tsx` and `AnatomicalGeometries.ts`, were removed.

## Art upgrade

**Status (2026-12-26): art complete.** The Bout 1 look is approved for all bouts. All six bouts are done and approved. Style: painterly realism.

### Where things are

| File | Holds |
|---|---|
| `sculpt.ts` | Mesh tools: `loft` (plates, cloth, columns), `sweep` (tubes), `blade`, `sdfMesh` (hands), `merge`, `place`, `mirrorX`, `boxUV` |
| `hands.ts` | Player glove and knight gauntlets |
| `artMaterials.ts` | `scanned()` for photo textures, `forged()` for metal, and the reflection image |
| `SirAldricHighPoly.tsx`, `CastleCourtyardHighPoly.tsx` | Armored rival; stone arena. Also exports masonry helpers |
| `IsoldeHighPoly.tsx`, `MoonlitAlleyHighPoly.tsx` | Rival with a face, hair and cloth; timber and street arena |
| `VaneHighPoly.tsx`, `PirateShipHighPoly.tsx` | Rival with beard, open coat and leather straps; rocking timber deck, rigging, guns, sea and sky |
| `LafcadioHighPoly.tsx`, `GothicLibraryHighPoly.tsx` | Unmasked face with cut eyelids, spectacles, bun and long skirt; bookcases, vault, stained glass and furniture |
| `KaelHighPoly.tsx`, `IcyCavernsHighPoly.tsx` | Fur (`fur()` grows tufts on any surface), lamellar, mail and runes (`rune()`); basalt columns, frozen falls, crystals, lake ice, aurora and snow |
| `KyronHighPoly.tsx`, `OrbitalBridgeHighPoly.tsx` | Armor plates laid on a body (`plate()`, `edging()`, `conduit()`), plasma shaders, fins and halo, `PlayerPlasmaRapier`; ribbed hall, round window, reactor, planet and nebula |
| `Game.tsx` | `COURTYARD_LIGHT`, `SHIP_LIGHT`, `LIBRARY_LIGHT`, `CAVERN_LIGHT`, `STATION_LIGHT`, `ALLEY_LIGHT`, `PostEffects`, `QUALITY_LEVELS`, `SlowFrameWatch` |
| `public/CREDITS.md` | Source and license of every download |

### Rules

- Don't move joint positions or the `bladeBase` and `bladeTip` anchors. Combat animates and measures them in code.
- Loft rings are `[y, halfWidth, frontDepth, backDepth, zOffset?]`. Angle 0 faces +Z.
- In fist space the grip runs along +Y, the forearm leaves toward +Z, and the back of the hand faces +X.
- Merge geometry per material and build it once (see `cached` in the Bout 1 files).
- Use CC0 downloads only and add each one to `public/CREDITS.md`. The plan was 10 to 25 MB for all six arenas and Bout 1 uses about 10, so reuse textures.
- The post-processing composer turns off the renderer's tone mapping, so `PostEffects` adds it back. Balance each arena in its own light table in `Game.tsx`, such as `SHIP_LIGHT`.
- Bright greens turn white after tone mapping. Keep red and blue low, for example `[0.02, 1.0, 0.36]`.
- Kyron's `power` value runs from 0 to 1 in Phase II and drives his fins, halo, blade vents and glow. The title screen always shows Phase I.
- The ship deck must follow `getShipDeckMotion` exactly, with plank tops at y = 0. `Game.tsx` uses it to plant Vane's boots.
- Keep moving effects such as rain and spray behind the rival. Streaks near the camera look like a second blade.
- Never build the same part twice in one place, such as a post shared by two bookcases. The copies flicker against each other. Avoid rows of tiny far-off parts too.
- Don't build thin lines on distant surfaces as geometry. Near one pixel wide they flicker as the camera pans, and they can sink into bumpy stone. Paint them into a texture with mipmaps on a patch that follows the surface, as `buildCarvings` does.
- The library is only built as far back as the camera sees, so it has no wall behind the player.
- Kael's shoulders are at x ±0.315, as in the old rig and like Vane's. Isolde's and Lafcadio's are at ±0.275.
- The chainmail texture already repeats 3.5 times, so use a loft `uv` near 1.5. Higher values blur into plain cloth.
- The cavern is open at the back: land, sky and aurora sit beyond the mouth. Its rock casts no shadows, or it would block the key light.

### Next steps

1. Play Bouts 2 to 6 through Phase II and try the gold-target strikes on Isolde, Vane, Lafcadio, Kael and Kyron. None of this has been played by hand; Kael's and Kyron's Phase II were only triggered by script.
2. Remove the texture makers in `PbrMaterials` that nothing uses since the old art went.
3. Try it on a real phone.

### Checking the art

- **Overlapping plates:** look from close up and from the sides. Clipping at the hips was invisible from the game camera.
- **Lighting:** check Noon, Afternoon, Midnight and Fog.
- **Flicker:** check the title screen's camera pan too, because it moves much further than the bout camera. Measure the thin details themselves, since a whole-picture average hides them, and try the 0.75 quality level.
- **Other arenas:** in the browser's local storage, set `unlockedByTier.squire` to 6 in `swashbuckler-progress-v1`, then reload. Put it back afterwards.
- **Hidden browser pane:** the page stops drawing. Call `setFrameloop('never')` on the store, then `fiber.advance(t)` with `t` rising by 1/60 each time. This plays a bout frame by frame.
- **Speed:** don't trust frame rates from an embedded or background browser pane, which slows pages down. Time whole frames in the console instead, on the dev server:

```js
const url = performance.getEntriesByType('resource').map((r) => r.name).find((n) => /three_fiber/.test(n));
const fiber = await import(url);
const {gl} = [...fiber._roots.values()][0].store.getState();
const ctx = gl.getContext();
const times = [];
for (let i = 0; i < 150; i++) {
  const start = performance.now();
  fiber.advance(start / 1000);
  ctx.bindFramebuffer(ctx.FRAMEBUFFER, null);
  ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, new Uint8Array(4)); // waits for the GPU
  gl.resetState();
  if (i >= 30) times.push(performance.now() - start);
}
times.sort((a, b) => a - b)[60]; // median in ms; 60 fps needs under 16.7
```

Measured this way at 1440x900 on the development Mac, the title screen took about 15 ms at full quality, against 8 ms with the old art. At 1100x800, the ship and the alley both took about 10 ms (2026-12-25). At 1200x800, the library took about 9 ms and the alley and ship about 10 ms (2026-12-26). In a 1280x960 canvas, the caverns took 9.2 to 9.9 ms, the alley 10.1 to 10.3 and the library 8.7 (2026-12-26). The Orbital Bridge mostly took 8 to 10.5 ms, and 8.5 to 8.8 in Phase II, with single readings of 14 and 15 ms (2026-12-26). The Mac sometimes slows down and doubles every reading, so repeat a high one before trusting it. Results vary by a few ms, so alternate versions when comparing. The courtyard lowers its own detail when it stays under 45 fps, so check the canvas size first: 1800x1125 is full quality at that window size on a high-density screen.

## To revisit

- Difficulty and attack signals: right for now.
- Impact of Breath in real bouts: do players come close to running out, and is the 75% riposte bonus noticeable?
- Other ideas: practice mode, settings and reduced motion, title logo and boss portraits.
- **Clipping when opponents move (later round of fixes):** some of the rivals' movements pass through their own bodies. For example, Vane's arm goes through his chest when he swings. Check every rival's swings, not just Vane's.

## Before publishing the game

- Confirm the right to use the three Google Playground music tracks (Aldric, Vane, Lafcadio), or replace them.
- Play the public build once; it has only been built, not played.

## Not yet tested

Touch controls on a real phone, sound, tutorial retry and pause-menu restart, and the rally fix. A scripted Bout 1 reached Phase II and victory, but the Phase II title-screen fix was not checked.

## Type check

`npx tsc --noEmit` runs clean.
