// Generates the home-screen icons (public/icons, src/app/apple-icon.png). Run: node scripts/make-icons.mjs
import sharp from "sharp";
const svg = (size, pad) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="#121212"/>
  <g transform="translate(${pad} ${pad}) scale(${(100 - 2 * pad) / 100})">
    <text x="50" y="72" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="68" fill="#e8dcc0">A</text>
    <rect x="30" y="80" width="40" height="2.2" fill="#e8dcc0" opacity="0.7"/>
  </g></svg>`);
const out = [["public/icons/icon-192.png", 192, 4], ["public/icons/icon-512.png", 512, 4], ["public/icons/maskable-512.png", 512, 16], ["src/app/apple-icon.png", 180, 6]];
for (const [file, size, pad] of out) await sharp(svg(size, pad)).png().toFile(file);
console.log("icons written");
