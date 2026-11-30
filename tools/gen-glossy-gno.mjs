import { writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const web = process.env.HM_WEB;
if (!web) throw new Error("Set HM_WEB to the web folder of the Hungry Minds repository");
const { BODY, D, eyes, hats, outfits, onTone, TONE_BASE, TONE_DARK, TONE_CONTRAST, CLASH_DISTANCE, SHADE_DISTANCE } = await import(join(web, "lib/game/glossyParts.ts"));
const { PALETTE, TONES } = await import(join(web, "lib/game/look.ts"));

const N = 11;
const q = (s) => JSON.stringify(s);
const part = (z) => `{${q(z.d)}, ${q(z.f)}, ${q(z.s)}, ${q(String(z.w))}}`;
const table = (name, fn) =>
  `var ${name} = [${N}][]part{\n` + Array.from({ length: N }, (_, i) => `\t{${fn(i).map(part).join(", ")}},`).join("\n") + `\n}\n`;
const strs = (a) => `[${a.length}]string{${a.map(q).join(", ")}}`;

for (let t = 0; t < TONES.length; t++) {
  const [, base, dark] = PALETTE[TONES[t]];
  if (base !== TONE_BASE[t] || dark !== TONE_DARK[t]) throw new Error(`palette and TONE_* disagree for ${TONES[t]}`);
}

const head = "package glossy\n\n";
const parts =
  head +
  `type part struct {\n\td, f, s, w string\n}\n\n` +
  `const body = ${q(BODY)}\n\nconst ink = ${q(D)}\n\nconst clashSq = ${CLASH_DISTANCE * CLASH_DISTANCE}\n\nconst shadeSq = ${SHADE_DISTANCE * SHADE_DISTANCE}\n\n` +
  `var toneNames = ${strs(TONES)}\n\n` +
  `var palette = [${TONES.length}][3]string{\n` + TONES.map((t) => `\t${strs(PALETTE[t])},`).join("\n") + `\n}\n\n` +
  `var ghost = ${strs(PALETTE.ghost)}\n\n` +
  `var toneContrast = ${strs(TONE_CONTRAST)}\n\n` +
  table("eyeParts", eyes) + "\n" + table("hatParts", hats) + "\n" + table("outfitParts", outfits);

const ser = (list) => list.map((z) => `${z.d}|${z.f}|${z.s}|${z.w}\n`).join("");
const sha = (s) => createHash("sha256").update(s).digest("hex");
const toneSet = (t) =>
  Array.from({ length: N }, (_, i) => (t < 0 ? ser(hats(i)) + ser(outfits(i)) : ser(onTone(hats(i), t)) + ser(onTone(outfits(i), t)))).join("");
const looks = [
  { tone: 0, eyes: 2, hat: 6, outfit: 1 },
  { tone: 4, eyes: 10, hat: 4, outfit: 4 },
  { tone: 11, eyes: 6, hat: 8, outfit: 10 },
];
const golden =
  head +
  `var goldenEyes = ${q(sha(Array.from({ length: N }, (_, i) => ser(eyes(i))).join("")))}\n\n` +
  `var goldenGhost = ${q(sha(toneSet(-1)))}\n\n` +
  `var goldenTones = ${strs(TONES.map((_, t) => sha(toneSet(t))))}\n\n` +
  `var goldenLooks = []goldenLook{\n` +
  looks.map((l) => `\t{Look{${l.tone}, ${l.eyes}, ${l.hat}, ${l.outfit}}, ${q(ser(eyes(l.eyes)) + ser(onTone(hats(l.hat), l.tone)) + ser(onTone(outfits(l.outfit), l.tone)))}},`).join("\n") +
  `\n}\n`;

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "gno", "p", "glossy");
writeFileSync(join(out, "parts_gen.gno"), parts);
writeFileSync(join(out, "golden_gen_test.gno"), golden);
console.log("wrote", join(out, "parts_gen.gno"), parts.length, "bytes;", join(out, "golden_gen_test.gno"), golden.length, "bytes");
