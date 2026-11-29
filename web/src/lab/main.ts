import "../index.css"
import { createShelf, createPreview, type Figure } from "@/three/shelf"
import { createGnome, type GnomeStyle } from "@/three/gnome"
import { hobwitFigure, loadFelt } from "@/three/felt"
import type { SceneKind } from "@/three/scenes"
import { LOOK_NAMES, TONES } from "@/game/look"
import type { Look, MoodName } from "@/chain/types"

const SAMPLE: { id: number; name: string; look: Look; mood: MoodName; forSale: boolean }[] = [
  { id: 1, name: "Star", look: { tone: 0, eyes: 3, hat: 1, outfit: 0 }, mood: "full", forSale: false },
  { id: 2, name: "Lantern", look: { tone: 1, eyes: 10, hat: 5, outfit: 3 }, mood: "content", forSale: false },
  { id: 3, name: "Mug", look: { tone: 4, eyes: 8, hat: 3, outfit: 4 }, mood: "hungry", forSale: false },
  { id: 4, name: "Pouch", look: { tone: 2, eyes: 0, hat: 6, outfit: 5 }, mood: "asleep", forSale: false },
  { id: 5, name: "Night", look: { tone: 11, eyes: 1, hat: 0, outfit: 10 }, mood: "full", forSale: true },
]

const STYLES: { id: SceneKind; label: string; note: string }[] = [
  { id: "studio", label: "A · Studio", note: "The brand vitrine: violet studio, lime and white pedestals, brass name plaques, lime rim light." },
  { id: "tavern", label: "B · Tavern shelf", note: "A wooden shelf in a gnome tavern at night: plank wall, warm string lights, soft bokeh, brass plaques." },
  { id: "toybox", label: "C · Toy box", note: "A designer-toy catalogue: cream sweep, pastel pucks, soft daylight and big soft shadows." },
]
const material: GnomeStyle = "vinyl"

const root = document.getElementById("lab")!
root.innerHTML = `
<main class="min-h-screen bg-[var(--hero)] text-white">
  <header class="gutter flex flex-wrap items-center gap-3 py-4">
    <span class="poster text-3xl">Hobwit</span>
    <span class="rounded-full border border-white/30 px-3 py-1 font-mono text-xs">gnome lab · sample figures, not chain data</span>
    <nav class="ml-auto flex flex-wrap gap-2" aria-label="Scene" data-styles></nav>
  </header>
  <section class="gutter">
    <h1 class="poster text-[clamp(56px,10vw,140px)]">Pick the <span class="text-lime">shelf</span></h1>
    <p class="mt-2 max-w-xl text-lg text-white/85" data-note></p>
  </section>
  <div class="relative h-[min(62vh,560px)] min-h-[380px] w-full" data-shelf></div>
  <section class="gutter grid items-center gap-8 bg-ink py-12 lg:grid-cols-2">
    <div class="relative h-[420px]" data-preview></div>
    <div>
      <h2 class="poster text-6xl">Every <span class="text-lime">look</span></h2>
      <p class="mt-3 text-white/75">The same four on-chain fields drive the gnome: colour → hat, eyes → face, hat → hat style, outfit → coat and accessory. Moods change the brows, the hat droop and the colour.</p>
      <div class="mt-5 grid grid-cols-2 gap-2" data-controls></div>
    </div>
  </section>
</main>`

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
let style: SceneKind = (new URLSearchParams(location.search).get("scene") as SceneKind) || "tavern"
const felt = new URLSearchParams(location.search).get("felt") !== "0"
const figure = (): Figure => (o) => (felt ? hobwitFigure(o) : createGnome({ ...o, style: material }))
let shelf: ReturnType<typeof createShelf> = null
let preview: ReturnType<typeof createPreview> = null
const look: Look = { tone: 0, eyes: 3, hat: 2, outfit: 1 }

function mount() {
  shelf?.dispose()
  preview?.dispose()
  const host = root.querySelector<HTMLElement>("[data-shelf]")!
  host.innerHTML = ""
  shelf = createShelf(host, reduced, figure(), style)
  host.style.background = shelf?.background ?? ""
  shelf?.setMinds(SAMPLE)
  shelf?.select(1)
  const ph = root.querySelector<HTMLElement>("[data-preview]")!
  ph.innerHTML = ""
  preview = createPreview(ph, look, reduced, figure())
  root.querySelector("[data-note]")!.textContent = STYLES.find((s) => s.id === style)!.note
  root.querySelectorAll<HTMLButtonElement>("[data-style]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.style === style)))
}

const nav = root.querySelector("[data-styles]")!
for (const s of STYLES) {
  const b = document.createElement("button")
  b.type = "button"
  b.dataset.style = s.id
  b.textContent = s.label
  b.className = "h-11 rounded-full px-5 text-sm font-semibold bg-black/20 aria-pressed:bg-lime aria-pressed:text-ink"
  b.addEventListener("click", () => {
    style = s.id
    history.replaceState(null, "", `?scene=${s.id}`)
    mount()
  })
  nav.appendChild(b)
}

const controls = root.querySelector("[data-controls]")!
const fields: [keyof Look, string, readonly string[]][] = [
  ["tone", "Colour", TONES],
  ["eyes", "Eyes", LOOK_NAMES.eyes],
  ["hat", "Hat", ["Classic", "Floppy", "Pompom", "Crown", "Star", "Flowers", "Stripes", "Bell", "Wizard", "Mushroom", "Halo"]],
  ["outfit", "Outfit", ["Plain", "Scarf", "Bow tie", "Lantern", "Apron", "Leather apron", "Pearls", "Medal", "Knit collar", "Tie", "Lei"]],
]
for (const [key, label, names] of fields) {
  const b = document.createElement("button")
  b.type = "button"
  b.className = "flex h-12 items-center justify-between rounded-2xl bg-white/10 px-4 text-left text-sm hover:bg-white/15"
  const render = () => (b.innerHTML = `<span class="opacity-70">${label}</span><span class="font-semibold">${names[look[key]]}</span>`)
  render()
  b.addEventListener("click", () => {
    look[key] = (look[key] + 1) % names.length
    render()
    preview?.setLook(look)
  })
  controls.appendChild(b)
}

loadFelt().catch(() => undefined).finally(mount)
