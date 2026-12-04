// #5919 / #3303 (owner's decision, 12-03): every model's engine path now takes --kv, so the Models screen's "Context memory" select is shown for all of them
// except Ling-3.2-Air (strata-ling32 parses no --kv). Each family offers only the formats its engine parses, in words setup maps to the engine's own
// (setup.py Q36_/HY4_/INKLING_KV_FORMATS): Qwen3.6 INT8 and Q4, Hy4-Flash INT8 and FP16, Inkling-2-Mini FP8 and FP16, the Qwen3.8-Flash-Next groups INT8, Q4 and K8/V4.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const read = p => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8').replace(/\r\n/g, '\n');
const screen = read('../src/components/NativeModels.tsx');
const built = await build({ entryPoints: [fileURLToPath(new URL('../src/lib/native-catalog.ts', import.meta.url))], bundle: true, write: false, platform: 'node', format: 'esm', loader: { '.json': 'json' } });
const catalog = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);

const size = (id, extra = {}) => ({ id, model: id.toUpperCase(), ...extra });
const FAMILIES = [
  { family: 'qwen', title: 'Qwen3.8-Flash-Next', images: true, sizes: [size('iq3_s')] },
  { family: 'swift', title: 'Swift 1.5', images: true, sizes: [size('swift-iq3_xxs')] },
  { family: 'qwen36', title: 'Qwen3.6-35B-A3B', images: true, sizes: [size('qwen36-ud-q4_k_xl')] },
];

test('every family but Ling-3.2-Air has the KV choice', () => {
  const groups = catalog.nativeCatalogModels(FAMILIES);
  const of = id => groups.find(g => g.sizes.some(s => s.id === id))?.family;
  assert.equal(catalog.hasKvChoice(of('iq3_s')), true);
  assert.equal(catalog.hasKvChoice(of('swift-iq3_xxs')), true, 'Swift 1.5 (#5919 reporter) keeps the select');
  assert.equal(catalog.hasKvChoice(of('qwen36-ud-q4_k_xl')), true, '#3303: strata-q36 parses --kv int8|q4_0 now');
  assert.equal(catalog.hasKvChoice('hy4-flash'), true, 'strata-hy4 takes --kv q8');
  assert.equal(catalog.hasKvChoice('inkling-2-mini'), true, 'strata-inkling takes --kv fp8');
  assert.equal(catalog.hasKvChoice('ling-3.2-air'), false, 'strata-ling32 parses no --kv at all');
  assert.equal(catalog.hasKvChoice(undefined), true, 'nothing selected yet: the page as before');
  assert.equal(catalog.hasKvChoice('some-feed-family'), true, 'feed families keep the choice they had');
});

test('each family offers only the formats its engine parses', () => {
  assert.deepEqual(catalog.kvChoices('qwen'), ['int8', 'q4_0', 'k8v4']);
  assert.deepEqual(catalog.kvChoices('qwen36'), ['int8', 'q4_0', 'k8v4'], 'an unknown group keeps the Flash-Next formats');
  assert.deepEqual(catalog.kvChoices('qwen3.6'), ['int8', 'q4_0']);
  assert.deepEqual(catalog.kvChoices('hy4-flash'), ['int8', 'fp16'], 'no 4-bit MLA cache exists');
  assert.deepEqual(catalog.kvChoices('inkling-2-mini'), ['fp16', 'fp8'], 'the int caches are CUDA-only; the app offers what every card takes');
});

test('the select is drawn once, from the family list, and a carried-over choice snaps', () => {
  assert.match(screen, /<Select ariaLabel=\{tr\("Native KV format"\)\} value=\{kv\} options=\{kvOptions\.map\(/);
  assert.equal(screen.split('ariaLabel={tr("Native KV format")}').length, 2, 'one KV select');
  assert.match(screen, /const kvOptions = kvListFor\(selectedFamily\?\.family\)/);
  assert.match(screen, /if \(hasKvChoice\(selectedFamily\?\.family\) && kvOptions\.length && !kvOptions\.some\(c => c\.value === kv\)\) setKv\(kvOptions\[0\]\.value\)/);
});

test('a saved --kv of any family comes back normalized and goes to setup', () => {
  assert.match(screen, /setKv\(installed\.kv \?\? 'int8'\);/, 'the saved format is shown when the model opens');
  assert.match(screen, /const values = useMemo\(\(\) => \(\{[^}]*\bkv,/, 'the chosen format goes to the plan / setup');
  const control = read('../server/native-control.mjs');
  const savedKv = control.match(/function savedKv\(config,model,catalog\)\{[\s\S]*?\n\}/)[0];
  assert.match(savedKv, /'hy4-flash','inkling-2-mini'/, 'the special families read their saved --kv back too');
  assert.match(savedKv, /'q8':'int8','k8v8':'int8'/, 'the engine words read as the formats the screen offers');
  const installArgs = control.match(/function installArgs\(args,confirm\)\{[\s\S]*?\n\}/)[0];
  assert.match(installArgs, /ling\)\{[\s\S]*?kv:undefined/, 'Ling-3.2-Air never gets a --kv it does not parse');
  const mcp = read('../../../terminal/tools/strata_mcp.py');
  assert.match(mcp, /"kv": val\("--kv"\)/, 'the installed model reports the --kv of its run config');
});
