// Generates simple flat SVG illustrations for placeholder (not-owned) items.
import { mkdirSync, writeFileSync } from "node:fs";
const out = "public/seed/placeholders"; mkdirSync(out, { recursive: true });
const shade = (hex, f) => "#" + [1,3,5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i+2), 16) * f))).toString(16).padStart(2, "0")).join("");
const wrap = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800"><rect width="600" height="800" fill="#ece8df"/>${body}<text x="300" y="776" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="18" letter-spacing="4" fill="#9a958b">ILLUSTRATION</text></svg>`;
const pants = (c, { wide = 0, cargo = false, cuff = false } = {}) => {
  const d = shade(c, 0.82), w = wide;
  return wrap(`<path d="M180 110 H420 L${440 + w} 700 H${330 + w / 3} L300 300 L${270 - w / 3} 700 H${160 - w} Z" fill="${c}"/>
  <rect x="180" y="110" width="240" height="34" fill="${d}"/>
  <path d="M300 144 V300" stroke="${d}" stroke-width="4"/>
  <path d="M200 150 Q230 200 262 152 M400 150 Q370 200 338 152" stroke="${d}" stroke-width="4" fill="none"/>
  ${cargo ? `<rect x="${172 - w * 0.6}" y="380" width="70" height="90" rx="6" fill="${d}"/><rect x="${358 + w * 0.6}" y="380" width="70" height="90" rx="6" fill="${d}"/>` : ""}
  ${cuff ? `<rect x="${160 - w}" y="672" width="${110 + w * 0.67}" height="28" fill="${d}"/><rect x="${330 + w / 3}" y="672" width="${110 + w * 0.67}" height="28" fill="${d}"/>` : ""}`);
};
const shoe = (c, kind) => {
  const d = shade(c, 0.78), sole = kind === "sneaker" ? "#f2f2ef" : shade(c, 0.55);
  const pair = (y, s) => {
    const upper = kind === "boot"
      ? `<path d="M120 ${y} V${y - 170} H250 V${y - 70} Q350 ${y - 75} 470 ${y - 30} Q490 ${y} 470 ${y} Z" fill="${c}"/><rect x="180" y="${y - 165}" width="40" height="110" fill="${d}"/>`
      : `<path d="M110 ${y} Q105 ${y - 85} 160 ${y - 92} Q220 ${y - 95} 260 ${y - 70} Q370 ${y - 60} 470 ${y - 25} Q495 ${y} 470 ${y} Z" fill="${c}"/>`;
    const detail = kind === "sneaker" ? `<path d="M230 ${y - 75} L300 ${y - 40} M250 ${y - 68} L320 ${y - 35}" stroke="${d}" stroke-width="6"/>`
      : kind === "loafer" ? `<path d="M250 ${y - 66} Q330 ${y - 58} 380 ${y - 44}" stroke="${d}" stroke-width="10" fill="none"/>`
      : kind === "derby" ? `<path d="M240 ${y - 72} L330 ${y - 48}" stroke="${d}" stroke-width="5"/><circle cx="260" cy="${y - 66}" r="5" fill="${d}"/><circle cx="290" cy="${y - 58}" r="5" fill="${d}"/>` : "";
    return `<g transform="translate(0 ${s})">${upper}${detail}<rect x="105" y="${y}" width="372" height="${kind === "sneaker" ? 26 : 16}" rx="8" fill="${sole}"/></g>`;
  };
  return wrap(pair(380, 0) + pair(380, 260));
};
const belt = (c) => { const d = shade(c, 0.7); return wrap(`<g transform="rotate(-20 300 400)"><rect x="40" y="370" width="520" height="60" rx="8" fill="${c}"/><rect x="40" y="380" width="520" height="2" fill="${d}"/><rect x="40" y="418" width="520" height="2" fill="${d}"/><rect x="420" y="355" width="70" height="90" rx="8" fill="none" stroke="#b9b2a2" stroke-width="12"/>${[120,170,220].map(x=>`<circle cx="${x}" cy="400" r="6" fill="${d}"/>`).join("")}</g>`); };
const files = {
  "jeans-indigo": pants("#2e3c5e", { cuff: true }), "chinos-khaki": pants("#c2ad86"), "trousers-charcoal": pants("#3b3b3d", { wide: -10 }),
  "linen-cream": pants("#e8dfcc", { wide: 30 }), "cargo-black": pants("#1d1d1d", { wide: 24, cargo: true }),
  "sneakers-white": shoe("#f3f1ec", "sneaker"), "loafers-brown": shoe("#5a3b2a", "loafer"), "derbies-black": shoe("#1a1a1a", "derby"),
  "chelsea-tan": shoe("#9b7048", "boot"), "belt-brown": belt("#5a3b2a"), "belt-black": belt("#1a1a1a"),
};
for (const [k, v] of Object.entries(files)) writeFileSync(`${out}/${k}.svg`, v);
console.log(Object.keys(files).length, "written");
