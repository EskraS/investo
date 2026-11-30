function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6D2B79F5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function gaussian(rng) {
  const u1 = Math.max(1e-7, rng())
  const u2 = rng()
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v))
}

// Deterministic Cup-and-Handle into breakout waypoints inspired by classic price-action structure
const WAYPOINTS = [
  { t: 0.0, price: 100 },
  { t: 0.16, price: 112 },
  { t: 0.30, price: 121 },
  { t: 0.44, price: 111 },
  { t: 0.58, price: 121 },
  { t: 0.70, price: 115 },
  { t: 0.84, price: 132 },
  { t: 1.0, price: 146 },
]

function targetAt(t) {
  for (let i = 1; i < WAYPOINTS.length; i++) {
    const prev = WAYPOINTS[i - 1]
    const next = WAYPOINTS[i]
    if (t <= next.t) {
      const local = (t - prev.t) / (next.t - prev.t)
      return prev.price + (next.price - prev.price) * local
    }
  }
  return WAYPOINTS[WAYPOINTS.length - 1].price
}

/**
 * Generates a deterministic OHLC candlestick series guided by a classic
 * Cup-and-Handle breakout structure, with Gaussian-distributed candle sizes.
 */
export function generateCandles(count, seed = 0x4D455249) {
  if (count < 1) return []

  const rng = mulberry32(seed)
  const candles = []
  let price = WAYPOINTS[0].price

  // Mean candle body size in price units; Gaussian puts most candles near average
  const avgBody = 2.1
  const stdBody = 0.85
  const impulseIndices = new Set([
    Math.round(count * 0.27),
    Math.round(count * 0.43),
    Math.round(count * 0.78),
    Math.round(count * 0.91),
  ])

  for (let i = 0; i < count; i++) {
    const nextTarget = targetAt((i + 1) / count)
    const gap = nextTarget - price
    const desiredDir = gap >= 0 ? 1 : -1

    // Follow structural direction strongly, with occasional counter-trend candles
    const followProb = Math.min(0.86, 0.64 + Math.abs(gap) * 0.03)
    const dir = rng() < followProb ? desiredDir : -desiredDir

    // Gaussian distribution centered at avgBody, with 3-4 standout impulse candles
    const rawBody = avgBody + gaussian(rng) * stdBody
    const isImpulse = impulseIndices.has(i)
    const bodySize = isImpulse
      ? 7.6 + rng() * 1.4
      : clamp(rawBody, 0.45, 3.8)

    const open = price
    const close = open + dir * bodySize
    const bullish = close >= open

    const bodyTop = Math.max(open, close)
    const bodyBottom = Math.min(open, close)

    const wickScale = isImpulse ? 1.6 : 1.0
    const wickMax = isImpulse ? 2.6 : 1.5
    const upperWick = clamp((0.7 + gaussian(rng) * 0.35) * wickScale, 0.15, wickMax)
    const lowerWick = clamp((0.7 + gaussian(rng) * 0.35) * wickScale, 0.15, wickMax)

    const high = bodyTop + upperWick
    const low = bodyBottom - lowerWick

    // Correlate volume with candle body/range; tall spikes stand higher while baseline bars sit smaller
    const activity = bodySize * 0.72 + (upperWick + lowerWick) * 0.28
    const spike = rng() < 0.14 ? 1.85 + rng() * 0.95 : 0.76
    const volume = clamp((activity * (0.85 + gaussian(rng) * 0.22)) * spike, 0.25, 22)
    const volJitter = (rng() - 0.5) * 0.16

    price = close
    candles.push({ open, high, low, close, bullish, volume, volJitter })
  }

  return candles
}
