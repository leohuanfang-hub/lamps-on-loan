// Lamps on Loan: load the pieces, light the lamps, lay the paper over the picture.
// Everything a film needs is a function of time, so the same second always gives the same frame.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';

const LATE = 1e-3;   // read a held drawing just after it starts, never on its edge
const json = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); });

export async function openWorld({ base = '/assets/' } = {}) {
  const [manifest, look] = await Promise.all([json(base + 'manifest.json'), json(base + 'look.json')]);
  const byId = new Map(manifest.pieces.map((p) => [p.id, p]));
  const loader = new GLTFLoader(), files = new Map(), pics = new Map();
  const file = (rel) => files.get(rel) || files.set(rel, loader.loadAsync(base + rel)).get(rel);
  const picture = (rel, flipY = true) => {
    const key = rel + flipY;
    if (!pics.has(key)) pics.set(key, new THREE.TextureLoader().loadAsync(base + rel).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = flipY; return t; }));
    return pics.get(key);
  };
  const glowSource = (await file(byId.get('glow').file)).scene;
  const step = 1 / look.drawings_per_second;
  const lamps = [];

  /** Put a piece in a scene. Sizes are real metres; the front faces +Z; the origin is on the floor.
   *  floor: the height of the ground under a lamp, where its glow fades out. Only needed on a bridge, a deck or a step. */
  async function add(parent, id, { at = [0, 0, 0], turn = 0, scale = 1, glow = true, glowBack = look.lamp_glow.back, floor = 0 } = {}) {
    const row = byId.get(id);
    if (!row) throw new Error(`No piece "${id}". See assets/manifest.json.`);
    const gltf = await file(row.file);
    const root = new THREE.Group(), body = cloneRig(gltf.scene);
    root.add(body);
    root.position.set(...at); root.rotation.y = THREE.MathUtils.degToRad(turn); root.scale.setScalar(scale);
    body.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; });
    parent.add(root);
    if (glow) for (const g of row.glow || []) {
      const card = glowSource.clone(), ground = { value: floor }, soft = { value: 1 };
      card.traverse((o) => {
        if (!o.isMesh) return;
        o.material = o.material.clone();
        Object.assign(o.material, { transparent: true, depthWrite: false, fog: false, opacity: look.lamp_glow.strength });
        fadeAtFloor(o.material, ground, soft);
        o.renderOrder = -1;
      });
      parent.add(card);
      lamps.push({ card, root, at: new THREE.Vector3(...g.at), size: g.r * look.lamp_glow.size, back: glowBack, floor, ground, soft });
    }
    const piece = { id, row, root, body };
    if (gltf.animations.length) rig(piece, gltf);
    if (row.faces) await faces(piece);
    if (row.joints?.[0]?.pivot) parts(piece);
    return piece;
  }

  function rig(piece, gltf) {
    const mixer = new THREE.AnimationMixer(piece.body), clips = new Map(gltf.animations.map((c) => [c.name, c]));
    let playing = null;
    piece.moves = [...clips.keys()];
    /** Show a move at time t. Drawn ten times a second, like the rest of the world. */
    piece.move = (name, t) => {
      const clip = clips.get(name);
      if (!clip) throw new Error(`${piece.id} has no move "${name}". It has: ${piece.moves.join(', ')}`);
      if (playing !== name) { mixer.stopAllAction(); mixer.clipAction(clip).reset().play(); playing = name; }
      mixer.setTime((drawn(t) + LATE) % clip.duration);
    };
    let table = null;
    /** Metres walked after t seconds: the planted foot never slides, because it is what moves the body. */
    piece.walked = (t) => {
      table ||= measureWalk(piece, clips.get('walk'));
      if (!table) return 0;
      const n = Math.max(0, Math.round(drawn(t) / step)), turns = table.length - 1;
      return (Math.floor(n / turns) * table[turns] + table[n % turns]) * piece.root.scale.x;
    };
    /** Walk from one point toward another and stand there on arrival. Returns true while walking. */
    piece.walk = (from, to, t) => {
      const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), far = a.distanceTo(b), gone = piece.walked(Math.max(0, t));
      piece.root.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      piece.root.position.lerpVectors(a, b, far ? Math.min(1, gone / far) : 1);
      const going = t >= 0 && gone < far;
      piece.move(going ? 'walk' : 'idle', Math.max(0, t));
      return going;
    };
  }

  // How far the body has come at each drawing of one walk cycle. The foot that pushes back is the one on the ground,
  // so the body goes forward by exactly that much and the foot stays where it is.
  function measureWalk(piece, clip) {
    if (!clip) return null;
    const twin = cloneRig(piece.body), mixer = new THREE.AnimationMixer(twin), v = new THREE.Vector3();
    const feet = ['LeftFoot', 'RightFoot'].map((n) => twin.getObjectByName(n));
    if (feet.some((f) => !f)) return null;
    mixer.clipAction(clip).play();
    const turns = Math.max(1, Math.round(clip.duration / step));
    const z = (i) => { mixer.setTime((i * step + LATE) % clip.duration); twin.updateMatrixWorld(true); return feet.map((f) => f.getWorldPosition(v).z); };
    const d = [0];
    for (let i = 0, last = z(0); i < turns; i++) { const now = z(i + 1); d.push(d[i] + Math.max(0, last[0] - now[0], last[1] - now[1])); last = now; }
    return d;
  }

  /** Doors, lids, wheels and tails. piece.part('door_leaf', 1) is one end of the move, 0 the other. Which end is open differs from piece to piece. */
  function parts(piece) {
    const found = new Map(piece.row.joints.map((j) => { const node = piece.body.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(j.part)); if (!node) throw new Error(`${piece.id}: part "${j.part}" is not in the file`); return [j.name, { j, node, rest: node.quaternion.clone(), at: node.position.clone(), axis: new THREE.Vector3(...j.axis).normalize() }]; }));
    piece.parts = [...found.keys()];
    piece.part = (name, k) => {
      const p = found.get(name);
      if (!p) throw new Error(`${piece.id} has no part "${name}". It has: ${piece.parts.join(', ')}`);
      const v = p.j.range[0] + (p.j.range[1] - p.j.range[0]) * k;
      if (p.j.move === 'slide') p.node.position.copy(p.at).addScaledVector(p.axis, v);
      else p.node.quaternion.setFromAxisAngle(p.axis, THREE.MathUtils.degToRad(v)).multiply(p.rest);
    };
  }

  async function faces(piece) {
    const maps = Object.fromEntries(await Promise.all(Object.entries(piece.row.faces).map(async ([k, rel]) => [k, await picture(rel, false)])));
    let mat = null;
    piece.body.traverse((o) => { if (o.isMesh && o.material.name === 'face') { mat = o.material = o.material.clone(); } });
    /** neutral, blink, talk, smile, worried, surprised or anger */
    piece.face = (name) => {
      if (!maps[name]) throw new Error(`${piece.id} has no face "${name}"`);
      if (mat) mat.map = maps[name];
    };
  }

  const drawn = (t) => Math.floor(t / step + 1e-6) * step;

  /** The night: sky colour, painted sky, far mountains, the moon and the air between them. */
  async function night(scene, { mountains = true, moon = [0, 5, -34], moonScale = 1 } = {}) {
    scene.background = new THREE.Color(look.sky.bottom);
    airInShader(look.fog.most);
    scene.fog = new THREE.Fog(look.fog.colour, look.fog.near, look.fog.far);
    const sky = await add(scene, 'night_sky', { at: [0, -6, -46], scale: 2.2 });
    sky.body.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.fog = false; } });
    if (mountains) for (const x of [-26, 0, 26]) await add(scene, 'comb_mountains', { at: [x, -1, -42] });
    if (moon) { const m = await add(scene, 'overdue_moon', { at: moon, scale: moonScale, glowBack: 2 }); m.body.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.fog = false; } }); return { sky, moon: m }; }
    return { sky };
  }

  /** A renderer with the last printing pass: the picture times the paper, plus the worn places. */
  async function printer(canvas, width, height) {
    const gl = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    gl.setPixelRatio(1); gl.setSize(width, height, false); gl.toneMapping = THREE.NoToneMapping;
    const tall = height > width, p = look.paper;
    const sheet = async (rel) => { const t = (await new THREE.TextureLoader().loadAsync(base + rel)); t.colorSpace = THREE.NoColorSpace; return t; };
    const [paper, worn] = await Promise.all([sheet(tall ? p.tall_file : p.file), sheet(tall ? p.tall_worn_file : p.worn_file)]);
    const target = new THREE.WebGLRenderTarget(width, height, { samples: 4, type: THREE.HalfFloatType });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { pic: { value: target.texture }, paper: { value: paper }, worn: { value: worn }, gain: { value: p.gain }, wear: { value: p.worn_strength }, dim: { value: 1 } },
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 u; uniform sampler2D pic, paper, worn; uniform float gain, wear, dim;
        void main(){
          vec3 c = sRGBTransferOETF(vec4(max(texture2D(pic, u).rgb, 0.), 1.)).rgb;
          c *= texture2D(paper, u).rgb * gain;
          c += texture2D(worn, u).rgb * wear * (1. - clamp(c, 0., 1.));
          gl_FragColor = vec4(c * dim, 1.);
        }` }));
    const flat = new THREE.Scene(), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    flat.add(quad); quad.frustumCulled = false;
    return {
      gl, width, height,
      draw(scene, camera, { dim = 1 } = {}) {
        scene.updateMatrixWorld(); camera.updateMatrixWorld();
        const to = new THREE.Vector3(), up = new THREE.Vector3(), eyeAt = camera.getWorldPosition(new THREE.Vector3());
        for (const l of lamps) {
          let shown = l.root.parent, o = l.root;
          while (o) { if (!o.visible) shown = null; o = o.parent; }
          l.card.visible = Boolean(shown);
          l.root.localToWorld(l.card.position.copy(l.at));
          to.copy(l.card.position).sub(eyeAt).normalize();
          l.card.position.addScaledVector(to, l.back);
          l.card.position.addScaledVector(up.set(0, 1, 0).applyQuaternion(camera.quaternion), -l.size * l.root.scale.x / 2);  // the card stands on its lower edge
          if (l.card.parent) l.card.parent.worldToLocal(l.card.position);
          l.ground.value = Math.min(l.floor, l.root.getWorldPosition(to).y);   // a lamp on the river is below the bank
          l.soft.value = l.size * l.root.scale.x * 0.35;
          l.card.quaternion.copy(camera.quaternion);
          l.card.scale.setScalar(l.size * l.root.scale.x);
        }
        quad.material.uniforms.dim.value = dim;
        gl.setRenderTarget(target); gl.render(scene, camera);
        gl.setRenderTarget(null); gl.render(flat, eye);
      },
    };
  }

  return { manifest, look, pieces: manifest.pieces, add, night, printer, drawn, clearLamps() { lamps.length = 0; } };
}

// The glow is a flat card behind the lamp. Where it would run into the ground it fades to nothing instead of being cut.
function fadeAtFloor(material, ground, soft) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { ground, soft });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float high;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nhigh = (modelMatrix * vec4(transformed, 1.)).y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float high; uniform float ground, soft;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a *= smoothstep(ground, ground + soft, high);');
  };
}

// Far things keep part of their own colour.
function airInShader(most) {
  const c = THREE.ShaderChunk;
  if (!c.fog_fragment.includes('/*most*/')) c.fog_fragment = c.fog_fragment.replace(/mix\(\s*gl_FragColor\.rgb\s*,\s*fogColor\s*,\s*fogFactor\s*\)/, `mix( gl_FragColor.rgb, fogColor, fogFactor * ${most.toFixed(3)} )/*most*/`);
}
export { THREE };
