
# swashbuckler

<img width="2990" height="2232" alt="rapier-fight" src="https://github.com/user-attachments/assets/2bf356a6-d2b6-481b-bf02-8954f01dca5c" />

A first-person fencing game for the browser. Read the attack, hold the matching guard, then riposte. Six bouts, three difficulty levels and a seven-lesson tutorial.

| Action | Key |
|---|---|
| Guard high, left, right, back | W, A, D, S |
| Quick riposte | Space |
| Critical riposte | Click the gold target |

Touch controls appear on phones.

## Development

Built with TypeScript, React, Three.js (react-three-fiber) and Vite.

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:5173.

| Command | Does |
|---|---|
| `npm run build` | Builds the public version into `dist` |
| `npx tsc --noEmit` | Checks types |

### Development notes

- **Art status:** Bout 1 (Sir Aldric and the Castle Courtyard), Bout 2 (Duchess Isolde and the Moonlit Alley), Bout 3 (Captain Vane and the Pirate Ship Deck), Bout 4 (Professor Lafcadio and the Gothic Library), Bout 5 (Warden Kael and the Icy Caverns), Bout 6 (Cmdr. Kyron and the Orbital Bridge) and the player's swords and glove have new, more detailed art.
- **How the art is made:** models are sculpted in code with the tools in `sculpt.ts`. There are no model files. Stone, sand, wood and leather use scanned textures.
- **Speed:** the game lowers its own detail on slower devices.
- **Working on the art:** start with [NOTES.md](NOTES.md), which covers the files, rules, next steps and how to measure speed.
- **Ideas and known issues:** see [IMPROVEMENTS.md](IMPROVEMENTS.md).

## Credits

Textures and reflection image: [Poly Haven](https://polyhaven.com), CC0. Details are in [public/CREDITS.md](public/CREDITS.md).
