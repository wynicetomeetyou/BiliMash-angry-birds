import { execFileSync } from 'node:child_process';
import { cp, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const extension = path.join(root, 'extension');
const dist = path.join(root, 'dist');
const output = path.join(dist, 'extension');
const readJSON = async file => JSON.parse(await readFile(file, 'utf8'));
const config = await readJSON(path.join(root, 'scripts/build-config.json'));
const manifest = await readJSON(path.join(extension, 'manifest.json'));

async function safeDirectory(directory) {
  const info = await lstat(directory).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  if (info && (!info.isDirectory() || info.isSymbolicLink())) throw new Error(`需要普通文件夹：${directory}`);
  return Boolean(info);
}

async function checkScripts(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) await checkScripts(file);
    else if (entry.name.endsWith('.js')) execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  }
}

async function bundle(directory) {
  if (!config.entries) return;
  const { build } = await import('esbuild');
  const media = config.mediaIndex ? await readJSON(path.join(extension, config.mediaIndex)) : null;
  if (media) {
    const paths = [...Object.values(media.sprites).map(sprite => sprite.file), ...Object.values(media.audio)];
    for (const file of new Set(paths)) await readFile(path.join(extension, 'media', file));
  }
  await build({
    absWorkingDir: root,
    entryPoints: config.entries,
    outdir: directory ?? output,
    write: Boolean(directory),
    bundle: true,
    format: 'iife',
    target: 'chrome120',
    loader: { '.css': 'text' },
    legalComments: 'eof',
    minify: config.minify,
    define: media ? { __MEDIA__: JSON.stringify(media) } : {},
  });
}

async function buildExtension() {
  await safeDirectory(dist);
  const hasPrevious = await safeDirectory(output);
  await mkdir(dist, { recursive: true });
  const staging = await mkdtemp(path.join(dist, '.build-'));
  if (path.dirname(staging) !== dist) throw new Error('构建临时目录超出 dist。');
  const next = path.join(staging, 'extension');
  const previous = path.join(staging, 'previous');
  let keepStaging = false;
  try {
    await cp(extension, next, { recursive: true });
    await bundle(next);
    for (const file of ['LICENSE', '安装与操作.md']) {
      await cp(path.join(root, file), path.join(next, file));
    }
    const notices = await readFile(path.join(root, 'THIRD_PARTY_NOTICES.md'), 'utf8');
    await writeFile(path.join(next, 'THIRD_PARTY_NOTICES.md'), notices.replaceAll('](extension/', ']('));
    const files = [manifest.background?.service_worker, manifest.action?.default_popup,
      ...manifest.content_scripts.flatMap(entry => [...(entry.js ?? []), ...(entry.css ?? [])]),
      ...Object.values(manifest.icons ?? {}), ...Object.values(manifest.action?.default_icon ?? {})].filter(Boolean);
    for (const file of new Set(files)) {
      const info = await lstat(path.join(next, file));
      if (!info.isFile() || !info.size) throw new Error(`缺少扩展文件：${file}`);
    }
    if (hasPrevious) await rename(output, previous);
    try {
      await rename(next, output);
    } catch (error) {
      if (hasPrevious) {
        keepStaging = true;
        await rename(previous, output);
        keepStaging = false;
      }
      throw error;
    }
    console.log(`已构建 ${manifest.name} ${manifest.version}\n浏览器加载目录 ${output}`);
  } finally {
    if (!keepStaging) await rm(staging, { recursive: true, force: true });
  }
}

try {
  if (process.argv.includes('--check')) {
    await checkScripts(extension);
    await bundle();
    console.log(`${manifest.name} ${manifest.version} 源码检查通过。`);
  } else {
    await buildExtension();
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
