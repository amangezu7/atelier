// One-off: crop + resize the original phone photos into public/seed/items.
// Usage: node scripts/prepare-seed-images.mjs <dir-with-1.jpg..20.jpg>
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import path from "node:path";
const src = process.argv[2];
const out = path.resolve("public/seed/items");
mkdirSync(out, { recursive: true });
// top offset (px) of a 1125x1500 crop from each 1125x2000 photo, chosen by eye
const top = [300, 330, 280, 420, 260, 400, 380, 400, 260, 300, 400, 420, 400, 230, 260, 160, 350, 380, 330, 260];
for (let n = 1; n <= 20; n++) {
  await sharp(path.join(src, `${n}.jpg`)).rotate()
    .extract({ left: 0, top: top[n - 1], width: 1125, height: 1500 })
    .resize(720, 960).jpeg({ quality: 80, mozjpeg: true })
    .toFile(path.join(out, `${String(n).padStart(2, "0")}.jpg`));
}
console.log("done");
