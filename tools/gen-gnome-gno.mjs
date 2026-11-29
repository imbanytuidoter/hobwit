import { writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"

const web = join(dirname(fileURLToPath(import.meta.url)), "..", "web", "src", "game")
const { D, eyes } = await import(join(web, "glossyParts.ts"))
const { PALETTE, TONES } = await import(join(web, "look.ts"))

const q = (s) => JSON.stringify(s)
const part = (z) => `{${q(z.d)}, ${q(z.f)}, ${q(z.s)}, ${q(String(z.w))}}`
const strs = (a) => `[${a.length}]string{${a.map(q).join(", ")}}`
const src =
  "package gnome\n\n" +
  `type part struct {\n\td, f, s, w string\n}\n\n` +
  `const ink = ${q(D)}\n\n` +
  `var palette = [${TONES.length}][3]string{\n` + TONES.map((t) => `\t${strs(PALETTE[t])},`).join("\n") + `\n}\n\n` +
  `var ghost = ${strs(PALETTE.ghost)}\n\n` +
  `var eyeParts = [11][]part{\n` + Array.from({ length: 11 }, (_, i) => `\t{${eyes(i).map(part).join(", ")}},`).join("\n") + `\n}\n`
const out = join(dirname(fileURLToPath(import.meta.url)), "..", "gno", "p", "gnome", "parts_gen.gno")
writeFileSync(out, src)
console.log("wrote", out, src.length, "bytes")
