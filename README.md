# Lamps on Loan 借灯渡

A woodblock-print world for films made with code. 818 pieces drawn in one look: a night market where the river runs backwards, and the everyday things around it. The rules of the look, and one command that turns a page of JavaScript into an MP4.

![The night market](assets/hero.jpg)

## Make the example film

```sh
npm install && npx playwright install chromium
npm run render          # writes out/first-loan.mp4, 13 seconds, 1080 x 1920
npm start               # browse every piece at http://127.0.0.1:4173
```

You need Node 20 or later and ffmpeg.

## Ask your agent for a new one

Open this folder in Claude Code or Codex and say:

> Read skills/lamps-on-loan/SKILL.md. Make a 10 second upright film: the boy walks along the bank and finds a lamp that has turned into a moth.

## What is inside

| | |
|---|---|
| `assets/` | 818 GLB models in real metres: 473 props, 111 buildings, 80 animals, 68 pieces of nature, 38 vehicles, 37 grounds, 11 people. People have a skeleton, six moves and seven faces. Many props, animals and vehicles have parts that move, such as doors, lids, wheels and tails |
| the set `market` | the 62 pieces of the night market itself. Start here: they carry the story and fit together best |
| the set `everyday` | the other 756, from a kettle to a skyscraper |
| `STYLE.md` | the look in seven rules and 17 colours |
| `src/world.js` | loads pieces, lights lamps, plays moves, prints on paper |
| `skills/` | the instructions an agent follows |
| `examples/first-loan/` | the film above, in one file you can change |

The Makmok team drew every piece in code, written with Claude and Codex. No image model or AI 3D tool was used. The look was influenced by existing animation; the shapes, people and story are this world's own.

The models are plain glTF, so they also open in Blender, Unity, Godot and Unreal. The paper and the lamp glow come from `src/world.js`, so there the pieces look flatter.

## Add a piece

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

- **Code and documentation:** [MIT](LICENSE).
- **Assets** (everything in `assets/`): [CC BY 4.0](LICENSE-ASSETS.md). Commercial use is fine. A finished film, picture or game needs no credit. If you pass on the files themselves, credit "Lamps on Loan by Makmok" and link here.
