import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { IMAGE_LIMITS } from '../src/lib/constants';

const COVER_MAX_BYTES = IMAGE_LIMITS.coverMaxBytes;
const NODE_MAX_BYTES = IMAGE_LIMITS.nodeMaxBytes;
const SUPPORTED_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

async function compressToWebp(inputPath: string, outputPath: string, maxBytes: number): Promise<number> {
  let quality = 84;
  let widthLimit = path.basename(outputPath).startsWith('cover.') ? 1200 : 1440;
  let buffer = await sharp(inputPath)
    .resize({ width: widthLimit, withoutEnlargement: true })
    .webp({ quality })
    .toBuffer();

  while (buffer.length > maxBytes && quality > 40) {
    quality -= 8;
    buffer = await sharp(inputPath)
      .resize({ width: widthLimit, withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();
  }

  while (buffer.length > maxBytes && widthLimit > 640) {
    widthLimit = Math.round(widthLimit * 0.8);
    buffer = await sharp(inputPath)
      .resize({ width: widthLimit, withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();
  }

  fs.writeFileSync(outputPath, buffer);
  return buffer.length;
}

async function run() {
  const targetRoot = process.argv[2]
    ? path.resolve(process.cwd(), process.argv[2])
    : path.resolve(process.cwd(), 'content', 'games');

  if (!fs.existsSync(targetRoot)) {
    console.error(`Target directory not found: ${targetRoot}`);
    process.exit(1);
  }

  const filesToProcess: string[] = [];
  function walk(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (SUPPORTED_EXTS.has(path.extname(entry.name).toLowerCase())) {
        filesToProcess.push(fullPath);
      }
    }
  }
  walk(targetRoot);

  if (filesToProcess.length === 0) {
    console.log('No PNG/JPG/WebP images found to optimize.');
    return;
  }

  let hasOverBudget = false;
  for (const inputPath of filesToProcess) {
    const ext = path.extname(inputPath);
    const baseName = path.basename(inputPath, ext);
    const outputPath = path.join(path.dirname(inputPath), `${baseName}.webp`);
    const maxBytes = baseName === 'cover' ? COVER_MAX_BYTES : NODE_MAX_BYTES;
    const size = await compressToWebp(inputPath, outputPath, maxBytes);
    const overBudget = size > maxBytes;
    if (overBudget) hasOverBudget = true;
    const status = overBudget ? 'FAIL(over budget)' : 'OK';
    console.log(`[${status}] ${path.relative(process.cwd(), outputPath)} (${Math.round(size / 1024)} KB)`);
  }

  if (hasOverBudget) {
    console.error('One or more images still exceed size budgets after compression.');
    process.exit(1);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
