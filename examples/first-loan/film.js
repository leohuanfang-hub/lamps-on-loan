// First loan: a 13 second film. Change a number, reload the page, then `npm run render`.
import { openWorld, THREE } from '/src/world.js';

const W = 1080, H = 1920, SECONDS = 13, FPS = 24;
const view = document.querySelector('canvas'), g = view.getContext('2d');
const ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

const LINES = [
  [0.3, 3.6, 'One night a year,\nthe river runs backwards.'],
  [4.3, 8.4, 'We lend a lamp\nto anyone who is lost.'],
  [9.2, 12.6, 'The moon was\nthe first one we lent.'],
];

try {
  const world = await openWorld(), { add } = world;
  const printer = await world.printer(document.createElement('canvas'), W, H);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 160);
  const { moon } = await world.night(scene, { moon: [0, 7.5, -30], moonScale: 1.25 });

  // The far bank: the loan house, a street of houses, two stalls. The river lies in front, a bridge crosses it.
  await Promise.all([
    add(scene, 'loan_house', { at: [0, 0, -9] }),
    add(scene, 'narrow_house', { at: [-6.6, 0, -9.5], turn: 8 }), add(scene, 'narrow_house', { at: [6.6, 0, -9.5], turn: -8 }),
    add(scene, 'moth_stall', { at: [-4.1, 0, -5.2], turn: 14 }), add(scene, 'steam_stall', { at: [4.1, 0, -5.2], turn: -14 }),
    add(scene, 'lantern_willow', { at: [-7.6, 0, -4.6] }), add(scene, 'persimmon_tree', { at: [7.4, 0, -4.8] }),
    add(scene, 'hump_bridge', { at: [0, 0, 0.6], turn: 90 }),
    add(scene, 'lamp_rack', { at: [-2.7, 0, 6.1], turn: 22 }), add(scene, 'tall_lamp', { at: [1.75, 0, 5.3] }), add(scene, 'tall_lamp', { at: [-1.75, 0, 4.9] }),
    add(scene, 'tag_tree', { at: [3.2, 0, 6.2] }), add(scene, 'shadow_jar', { at: [-1.75, 0, 7.4], turn: 20 }), add(scene, 'shadow_jar', { at: [-2.4, 0, 7.8], turn: -12, scale: 0.85 }),
    add(scene, 'chest', { at: [2.1, 0, 7.5], turn: -24 }),
    ...[-12, -4, 4, 12].flatMap((x) => [add(scene, 'river', { at: [x, -0.5, 0.6] })]),
    ...[-14, -10, -6, -2, 2, 6, 10, 14].flatMap((x) => [-5.4, -9.4, 6.6, 10.6].map((z) => add(scene, 'paving', { at: [x, 0, z] }))),
    ...[-5.2, 5].map((x) => add(scene, 'reeds', { at: [x, -0.4, 3.6] })),
    ...[[-9, 9, -24], [9, 11, -25], [-5, 14, -27], [6.5, 15.5, -27]].map((at) => add(scene, 'curl_cloud', { at })),
  ]);
  const ferry = await add(scene, 'ferry', { at: [4.6, -0.45, 1.6], turn: 12 });
  const floats = await Promise.all([[-2.8, 2.6], [-4.2, 0.2], [2.4, 3.2], [-3.2, -1.6], [3.1, -1.7]].map(([x, z]) => add(scene, 'floating_lamp', { at: [x, -0.42, z] })));
  const keeper = await add(scene, 'woman_moth_robe_lantern_staff', { at: [0.72, 0, 6.1], turn: -62 });
  const ghost = await add(scene, 'pale_hooded_ghost_lantern', {});
  const boy = await add(scene, 'boy_topknot_lantern_rack', { at: [2.35, 0, 6.35], turn: -52 });
  const moths = await Promise.all(Array.from({ length: 26 }, () => add(scene, 'returned_moth', { scale: 1.5 })));

  const look = (from, to, fov) => { camera.position.set(...from); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(...to); };

  function draw(t) {
    const d = world.drawn(t);                          // the world moves ten times a second, the camera every frame
    floats.forEach((f, i) => { const x = f.x0 ??= f.root.position.x; f.root.position.x = x - d * 0.16; f.root.position.y = -0.42 + Math.sin(d * 1.7 + i) * 0.03; });
    ferry.root.position.x = 4.6 - d * 0.12; ferry.root.position.y = -0.45 + Math.sin(d * 1.3) * 0.03;

    // The ghost comes along the near bank and stops in front of the keeper.
    const walking = ghost.walk([-2.6, 0, 7.5], [-0.62, 0, 6.6], t);
    if (!walking) { ghost.root.rotation.y = THREE.MathUtils.degToRad(72); ghost.move('hold', t); }
    const speaking = t > 4.4 && t < 7.2;
    keeper.move(speaking ? 'talk' : t > 9 ? 'wave' : 'idle', t);
    keeper.face(speaking ? (Math.floor(d * 5) % 2 ? 'talk' : 'smile') : d % 3 < 0.15 ? 'blink' : 'neutral');
    boy.move(t > 5.5 && t < 8 ? 'wave' : 'idle', t); boy.face(t > 5.5 ? 'smile' : 'neutral');

    // Unreturned lamps go up to the moon as moths.
    moths.forEach((m, i) => {
      const k = ((i * 0.618) % 1 + d * 0.055) % 1, a = i * 2.4 + d * 0.5, r = 1.1 + 2.6 * k;
      m.root.position.set(Math.cos(a) * r + (i % 2 ? 1.6 : -1.6) * (1 - k), 5 + k * 13, -13 - 12 * k + Math.sin(a) * 0.8);
      m.root.rotation.set(0.9, Math.sin(a) * 0.7, Math.cos(a) * 0.5); m.move('fly', t + i * 0.13);
    });
    moon.root.rotation.z = Math.sin(d * 0.6) * 0.02;

    if (t < 4) { const k = ease(t / 4); look(mix([0, 3.3, 18.6], [0, 2.9, 16.4], k), mix([0, 5.1, 0], [0, 4.7, 0], k), 44); }
    else if (t < 9) { const k = ease((t - 4) / 5); look(mix([0, 1.8, 13.2], [0, 1.75, 12.2], k), [0.08, 1.15, 6.2], 33); }
    else { const k = ease((t - 9) / 4); look(mix([0, 6.5, 6], [0, 7.5, 2], k), mix([0, 13, -30], [0, 14.6, -30], k), 40); }

    printer.draw(scene, camera, { dim: Math.min(1, (SECONDS - t) / 0.4) });
    g.drawImage(printer.gl.domElement, 0, 0);
    for (const [a, b, text] of LINES) if (t >= a && t < b) caption(text);
  }

  function caption(text) {
    g.font = '700 68px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.lineJoin = 'round';
    g.lineWidth = 16; g.strokeStyle = '#1d1620'; g.fillStyle = '#f1ece0';
    text.split('\n').forEach((s, i) => { g.strokeText(s, W / 2, 1560 + i * 84); g.fillText(s, W / 2, 1560 + i * 84); });
  }

  draw(0);
  window.film = { ready: true, seconds: SECONDS, fps: FPS, draw };
  if (!new URLSearchParams(location.search).has('render') && location.search !== '?render') {
    const start = performance.now();
    (function play() { draw(((performance.now() - start) / 1000) % SECONDS); requestAnimationFrame(play); })();
  }
} catch (e) { window.filmError = String(e.stack || e); throw e; }
