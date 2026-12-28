// Find pieces by word, in English or Chinese:  node scripts/find.mjs lantern door 灯
import { readFile } from 'node:fs/promises';
const words = process.argv.slice(2).map((w) => w.toLowerCase());
const { pieces } = JSON.parse(await readFile(new URL('../assets/manifest.json', import.meta.url)));
if (!words.length) { console.log('Say what to look for, such as: node scripts/find.mjs lantern door'); process.exit(1); }
for (const w of words) {
  const hits = pieces.filter((p) => [p.id, p.name, p.name_zh, ...(p.tags || [])].join(' ').toLowerCase().includes(w));
  console.log(`${w}: ${hits.length}`);
  for (const p of hits) console.log(`  ${p.id} | ${p.set} ${p.kind} | ${p.size_m.map((n) => +n.toFixed(2)).join(' x ')} m${p.moves ? ` | moves: ${p.moves.join(' ')}` : ''}${p.joints?.[0]?.pivot ? ` | parts: ${p.joints.map((j) => j.name).join(', ')}` : ''}`);
}
