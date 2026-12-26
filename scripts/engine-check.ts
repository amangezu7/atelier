import { buildSeed } from "../src/server/seed/build";
import { generateOutfits, versatility, enumerateViable } from "../src/lib/engine/generate";
import { analyzeGaps } from "../src/lib/engine/gaps";
import { DEFAULT_WEIGHTS } from "../src/lib/domain/models";
const db = buildSeed("u", true);
const name = new Map(db.items.map(i=>[i.id,i.name]));
console.log("seed outfit scores:", db.outfits.map(o=>`${o.name}=${o.compatibilityScore}`).join(", "));
for (const occ of ["smart-casual","business-professional","streetwear","date-night"] as const) {
  const t=Date.now(); const r = generateOutfits(db.items, {occasion: occ, season: "summer"}, {weights: DEFAULT_WEIGHTS, count: 4});
  console.log(`\n== ${occ} (${Date.now()-t}ms)`);
  for (const o of r) console.log(o.score.total, o.rank, o.components.map(c=>`${c.slot}:${name.get(c.itemId)}`).join(" | "), "\n   ", o.explanation);
}
const r = generateOutfits(db.items, {temperatureF: 40}, {weights: DEFAULT_WEIGHTS, count: 3});
console.log("\n== 40F"); for (const o of r) console.log(o.score.total, o.components.map(c=>`${c.slot}:${name.get(c.itemId)}`).join(" | "), "\n   ", o.explanation);
let t=Date.now(); const v = versatility(db.items, DEFAULT_WEIGHTS); console.log("\nviable total", enumerateViable(db.items, DEFAULT_WEIGHTS).length, "vers ms", Date.now()-t);
console.log([...v.entries()].map(([k,n])=>`${name.get(k)}:${n}`).join(", "));
t=Date.now(); const g = analyzeGaps(db.items, DEFAULT_WEIGHTS, {favoriteColors:[],avoidColors:[],preferredStyles:[]}); console.log("\ngaps ms", Date.now()-t);
for (const i of g.insights) console.log(" -", i.severity, i.title, "|", i.detail);
for (const rr of g.recommendations) console.log(" *", rr.priority, rr.rankScore, rr.title, rr.newOutfits, rr.unlocksOccasions, "|", rr.reason);
const tops = db.items.filter(i=>i.source!=="placeholder");
const g2 = analyzeGaps(tops, DEFAULT_WEIGHTS, {favoriteColors:[],avoidColors:[],preferredStyles:[]});
console.log("\nTOPS ONLY"); for (const rr of g2.recommendations.slice(0,5)) console.log(" *", rr.priority, rr.title, rr.newOutfits, rr.assumes, "|", rr.reason);
