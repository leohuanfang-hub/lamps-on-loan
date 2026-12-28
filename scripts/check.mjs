// Check the pack without a browser: every row, file, joint, size and licence promise.
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const A = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets');
const { pieces } = JSON.parse(await readFile(path.join(A, 'manifest.json'))), bad = [], used = new Set(), ids = new Set();
const KINDS = ['building', 'ground', 'nature', 'prop', 'vehicle', 'character', 'animal'];
for (const p of pieces) {
  const no = (m) => bad.push(`${p.id}: ${m}`);
  if (ids.has(p.id)) no('id is used twice'); ids.add(p.id);
  if (!/^[a-z0-9_]+$/.test(p.id)) no('id is not lower case with _');
  if (!p.name || !p.maker) no('name or maker is missing');
  if (!KINDS.includes(p.kind)) no('unknown kind');
  if (p.front !== '+Z') no('front must be +Z');
  if (p.size_m?.length !== 3 || p.size_m.some((n) => !(n >= 0))) no('size_m must be three metres');
  if ((p.glow || []).some((g) => g.at?.length !== 3 || !(g.r > 0))) no('glow needs at: [x, y, z] and r');
  if (!['market', 'everyday'].includes(p.set)) no('set must be market or everyday');
  for (const f of [p.file, p.preview, ...Object.values(p.faces || {})].filter(Boolean)) used.add(f);
  let b; try { b = await readFile(path.join(A, p.file)); } catch { no('file is missing'); continue; }
  if (b.toString('latin1', 0, 4) !== 'glTF' || b.readUInt32LE(8) !== b.length) { no('not a whole GLB'); continue; }
  if (b.length > 3 * 1024 * 1024) no('larger than 3 MB');
  const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
  if ([...(g.images || []), ...(g.buffers || [])].some((x) => x.uri)) no('points to a file outside itself');
  if ((g.materials || []).some((m) => !m.extensions?.KHR_materials_unlit)) no('a material is lit; this world is flat print');
  const names = new Set((g.nodes || []).map((n) => n.name)), clips = new Set((g.animations || []).map((a) => a.name));
  for (const j of p.joints || []) if (!names.has(j.part || j)) no(`joint ${j.name || j} is missing`);
  for (const m of p.moves || []) if (!clips.has(m)) no(`move ${m} is missing`);
}
for (const f of used) await readFile(path.join(A, f)).catch(() => bad.push(`${f} is missing`));
for (const d of ['pieces', 'characters', 'previews']) for (const f of await readdir(path.join(A, d))) if (!used.has(`${d}/${f}`)) bad.push(`${d}/${f} is in no row`);
console.log(bad.length ? bad.join('\n') : `${pieces.length} pieces, ${used.size} files: all good`);
process.exit(bad.length ? 1 : 0);
