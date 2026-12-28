---
name: lamps-on-loan
description: Make a short film in the Lamps on Loan world, a flat woodblock-print world with a night market of lamps and moth-roofed houses, eleven people, and hundreds of everyday things and animals. Use when asked for a film, scene or shot in this style, or when placing its GLB pieces with three.js.
---

# Make a Lamps on Loan film

Work in the root of the `lamps-on-loan` repository. It needs Node 20 or later, and ffmpeg for the MP4.

1. **First time only:** `npm install && npx playwright install chromium`.
2. **Read** `STYLE.md` for the look, then `examples/first-loan/film.js`. It shows every call you need.
3. **Choose pieces** from `assets/manifest.json`. There are 818, so search by word:
   `node scripts/find.mjs lantern door cat`. Start with the set `market`; it carries the look best. Use `everyday` for what it lacks. `assets/previews/<id>.webp` shows a piece.
4. **Copy** `examples/first-loan` to `examples/<your-film>` and change the title in `index.html` and rewrite `film.js`: the pieces, the shots in `draw(t)`, the lines. Keep two things as they are. The page's own `<canvas>` is 2D: draw the printed picture on it, then the words. At the end, set `window.film = { ready: true, seconds, fps, draw }`, which is what the renderer reads.
5. **Look before you render:** `node scripts/render.mjs examples/<your-film> out/look --at 0.5,3,6`, then open the PNG files and look at them. Take at least one frame from each shot. Fix what is wrong and look again.
6. **Render:** `node scripts/render.mjs examples/<your-film> out/<your-film>.mp4`.

## Calls

```js
const world = await openWorld();
const printer = await world.printer(canvas, 1080, 1920);          // or 1920, 1080
await world.night(scene, { moon: [0, 7.5, -30], moonScale: 1.25 }); // moon: null for none
const it = await world.add(scene, 'boy_topknot_lantern_rack', { at: [x, y, z], turn: 30, scale: 1 });
it.root.position; it.root.rotation;       // move it
it.move('talk', t);                       // people: idle walk hold talk wave sit. Animals: see the list
                                          // idle_free and walk_free (all but the boy): the same with the right arm posed differently
it.face('smile');                         // people: neutral blink talk smile worried surprised anger
const walking = it.walk([0,0,5], [2,0,5], t - 3); // sets off at 3 s, walks at its own pace, then stands
it.part('door_leaf', 1);                  // things with moving parts: 1 is one end of the move, 0 the other; it.parts lists them
it.root.visible = false;                  // hides it and its glow
world.drawn(t);                           // t held at ten drawings a second; use it for anything you move yourself
printer.draw(scene, camera, { dim: 1 });  // dim 0 is black
```

## What goes wrong

- **Time.** `draw(t)` must give the same picture for the same `t`, in any order. Set every position from `t`; never add to it. No `Math.random()`, no clock.
- **Size.** Pieces are in metres and already the right size. People are 1.4 to 2.2 m tall. Do not scale one to make it fit; move the camera.
- **Floor.** The top of `paving` is y = 0. Put `river` at y = -0.5, and floating things at about -0.45. Lay `river` every 8 m and `paving` every 4 m.
- **Ground pieces** can be thick. `walk_height_m` in the manifest is the height people stand at.
- **Tails, heads and wings** swing both ways, so 0.5 is their rest.
- **Front.** Pieces face +Z. `turn` is in degrees; 90 faces +X.
- **Walking.** Use `it.walk`. If you move a person yourself while `walk` plays, the feet slide. It also sets the turn on every call, so turn the person after it. Metres a second: woman in the moth robe 0.96, old man 0.91, boy 0.73, old woman 0.49, ghost 0.38.
- **River bank.** Its walking surface is y = 0 and its wall hangs below, with the water on the +Z side. The posts hide legs, so film from a little above.
- **Rain** is flat sheets. Turn them to face the camera. To make it fall, stack two and wrap them every 5 m. Use few, or it hides the people.
- **Behind the camera** there is nothing. The sky and mountains stand only toward -Z, so look that way.
- **A lit lamp on a bridge, a deck or a step** needs the height of what it stands on: `add(scene, 'hand_lamp', { at: [0, 1.2, 0], floor: 1.2 })`. Without it the glow is cut off in a straight line. On the bank and on the river it fades by itself.
- **The ghost** has no face, and from behind it is a plain white shape. Show it from the side or the front.
- **Upright films** show a lot of sky. Keep the moon or a roof in the top half.
- **Lamp yellow** is only for lit things.
