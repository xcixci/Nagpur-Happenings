import { copyFileSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import sharp from 'sharp';

const MAX_WIDTH = 1600;
const MAX_BYTES = 200 * 1024;
const SOURCE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic', '.tif', '.tiff']);
const root = process.cwd();
const sourceRoot = resolve(root, 'community-photos');
const outRoot = resolve(root, 'public', 'community-photos');

function sourceFile(dir: string, stem: string): string {
  let names: string[] = [];
  try {
    names = readdirSync(dir);
  } catch {
    return '';
  }
  const match = names.find((name) => {
    const ext = extname(name).toLowerCase();
    return SOURCE_EXT.has(ext) && name.slice(0, -ext.length).toLowerCase() === stem;
  });
  return match ? resolve(dir, match) : '';
}

async function publishPhoto(source: string, dest: string): Promise<number> {
  const ext = extname(source).toLowerCase();
  const size = statSync(source).size;
  if (ext === '.webp' && size <= MAX_BYTES) {
    const meta = await sharp(source).metadata();
    if ((meta.width ?? 0) > 0 && (meta.width ?? 0) <= MAX_WIDTH) {
      copyFileSync(source, dest);
      return size;
    }
  }
  return writeWebp(source, dest);
}

async function writeWebp(source: string, dest: string): Promise<number> {
  let quality = 78;
  let bytes = await sharp(source)
    .rotate()
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .webp({ quality, effort: 5 })
    .toBuffer();
  while (bytes.length > MAX_BYTES && quality > 40) {
    quality -= 8;
    bytes = await sharp(source)
      .rotate()
      .resize({ width: MAX_WIDTH, withoutEnlargement: true })
      .webp({ quality, effort: 5 })
      .toBuffer();
  }
  if (bytes.length > MAX_BYTES) {
    bytes = await sharp(source)
      .rotate()
      .resize({ width: Math.min(MAX_WIDTH, 1280), withoutEnlargement: true })
      .webp({ quality: 42, effort: 6 })
      .toBuffer();
  }
  writeFileSync(dest, bytes);
  return bytes.length;
}

async function main(): Promise<void> {
  rmSync(outRoot, { recursive: true, force: true });
  mkdirSync(outRoot, { recursive: true });

  let folders: string[] = [];
  try {
    folders = readdirSync(sourceRoot).filter((name) => {
      if (!/^[\w-]+$/.test(name)) return false;
      try {
        return statSync(resolve(sourceRoot, name)).isDirectory();
      } catch {
        return false;
      }
    });
  } catch {
    console.log('Community photos: 0');
    return;
  }

  let saved = 0;
  const oversized: string[] = [];
  for (const id of folders.sort()) {
    const sourceDir = resolve(sourceRoot, id);
    const outDir = resolve(outRoot, id);
    mkdirSync(outDir, { recursive: true });
    const stems = ['cover', '1', '2', '3', '4', '5', '6'];
    for (const stem of stems) {
      const source = sourceFile(sourceDir, stem);
      if (!source) {
        if (stem === 'cover') continue;
        break;
      }
      const dest = resolve(outDir, `${stem}.webp`);
      try {
        const size = await publishPhoto(source, dest);
        saved += 1;
        const kb = Math.round(size / 1024);
        console.log(`  ${id}/${stem}.webp  ${kb} KB`);
        if (size > MAX_BYTES) oversized.push(`${id}/${stem}.webp`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.warn(`  ${id}/${stem}  skipped: ${message}`);
      }
    }
    const founder = sourceFile(sourceDir, 'founder');
    if (founder) {
      const dest = resolve(outDir, 'founder.webp');
      try {
        const size = await publishPhoto(founder, dest);
        saved += 1;
        const kb = Math.round(size / 1024);
        console.log(`  ${id}/founder.webp  ${kb} KB`);
        if (size > MAX_BYTES) oversized.push(`${id}/founder.webp`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.warn(`  ${id}/founder  skipped: ${message}`);
      }
    }
  }
  console.log(`Community photos: ${saved}`);
  if (oversized.length > 0) {
    console.error(`These photos are still over 200 KB: ${oversized.join(', ')}`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
