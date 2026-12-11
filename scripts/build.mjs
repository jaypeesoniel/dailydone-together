import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const preview = process.argv.includes('--preview');
const config = { preview, url: '', publishableKey: '' };
if (!preview) {
  const url = process.env.DAILYDONE_SUPABASE_URL;
  const key = process.env.DAILYDONE_SUPABASE_PUBLISHABLE_KEY;
  const parsed = URL.canParse(url || '') ? new URL(url) : null;
  if (!parsed || parsed.protocol !== 'https:' || parsed.username || parsed.password ||
      parsed.pathname !== '/' || parsed.hash || parsed.search || !key ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
    throw new Error('Set DAILYDONE_SUPABASE_URL and DAILYDONE_SUPABASE_PUBLISHABLE_KEY to the public project values.');
  }
  config.url = parsed.origin;
  config.publishableKey = key;
}

const output = process.env.DAILYDONE_OUTPUT_DIR || 'dist';
const files = [
  'index.html', 'style.css', 'app.js', 'appearance.js', 'cloud.js', 'config.js',
  'together.js', 'emblems.js', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'logo.svg', 'shield.svg', 'manifest.webmanifest', 'VERSION.txt',
];
const require = createRequire(import.meta.url);
const sdk = join(dirname(require.resolve('@supabase/supabase-js')), 'umd/supabase.js');
const hash = createHash('sha256');
const configSource = 'window.DAILYDONE_CONFIG=' + JSON.stringify(config) + ';\n';
await mkdir(output, { recursive: true });
for (const file of files) {
  const data = file === 'config.js' ? configSource : await readFile(file);
  await writeFile(join(output, file), data);
  hash.update(data);
}
if (!preview) {
  hash.update(await readFile(sdk));
  await copyFile(sdk, join(output, 'supabase.js'));
} else {
  await rm(join(output, 'supabase.js'), { force: true });
}
const worker = await readFile('sw.js', 'utf8');
hash.update(worker);
const build = hash.digest('hex').slice(0, 20);
await writeFile(join(output, 'sw.js'), worker
  .replace("const BUILD = 'source-preview-2';", `const BUILD = '${build}';`)
  .replace('const CLOUD_BUNDLE = false;', `const CLOUD_BUNDLE = ${!preview};`));
await writeFile(join(output, '.nojekyll'), '');
console.log(`Built ${preview ? 'preview' : 'production'} shell ${build} in ${output}/`);
