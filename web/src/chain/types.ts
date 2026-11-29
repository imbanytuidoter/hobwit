export type MoodName = "full" | "content" | "hungry" | "starving" | "asleep" | "ghost"

export type Look = { tone: number; eyes: number; hat: number; outfit: number }

export type Service = { id: number; title: string; price: number; live: boolean }

export type MindSummary = {
  id: number
  name: string
  look: Look
  owner: string
  mood: MoodName
  food: number
  forSale: number
  delivered: number
  refunded: number
  ratingSum: number
  ratings: number
  thoughts: number
  open: number
  ghost: boolean
}

export type MindFull = MindSummary & {
  unclaimed: number
  asleepSince: number
  reapable: boolean
  services: Service[]
}

export type JobStatus = "open" | "delivered" | "refunded"

export type Job = {
  id: number
  mind: number
  service: number
  buyer: string
  owner: string
  prompt: string
  price: number
  fee: number
  deadline: number
  status: JobStatus
  reqHash: string
  respHash: string
  deliveredAt: number
  stars: number
}

export type Economy = {
  hatchPrice: number
  hatchFood: number
  thoughtCost: number
  deliveryFee: number
  foodBar: number
  revivePrice: number
  idlePerDay: number
  ghostAfter: number
  jobBlocks: number
  minPrice: number
  minted: number
  supply: number
  treasury: number
  responder: string
  modelKey: string
  model: string
  height: number
  now: number
}

export type Delivery = {
  jobId: number
  height: number
  txHash: string
  respHash: string
  response: string
  reply: string
  reasoning: string
  model: string
}
