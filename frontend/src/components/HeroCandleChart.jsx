import { useEffect, useRef } from 'react'
import { generateCandles } from '../candleSim'

const WICK_COLOR = '#EDE8DF'
const BULL_BODY_COLOR = '#EDE8DF'
const BEAR_BODY_COLOR = '#0d0f0f'
const BODY_BORDER_COLOR = '#EDE8DF'
const SMA_FAST_COLOR = '#EDE8DF'
const SMA_SLOW_COLOR = 'rgba(237, 232, 223, 0.52)'
const HORIZON_COLOR = 'rgba(237, 232, 223, 0.08)'
const SMA_FAST_PERIOD = 10
const SMA_SLOW_PERIOD = 34
const BG_BLUR = 'blur(0.5px)'
const REFLECT_BLUR = 'blur(0.8px)'
const DRAW_DURATION_MS = Math.round(3500 / 1.8)
const VOL_DURATION_MS = 1400

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3)
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v))
}

export default function HeroCandleChart() {
  const sectionRef = useRef(null)
  const canvasRef = useRef(null)

  useEffect(() => {
    const section = sectionRef.current
    const canvas = canvasRef.current
    if (!section || !canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = section.clientWidth || window.innerWidth
    let height = section.clientHeight || window.innerHeight
    const count = Math.max(64, Math.min(130, Math.round(width / 12)))
    const candles = generateCandles(count)

    let minLow = Infinity
    let maxHigh = -Infinity
    let maxVol = 0
    for (const c of candles) {
      if (c.low < minLow) minLow = c.low
      if (c.high > maxHigh) maxHigh = c.high
      if (c.volume > maxVol) maxVol = c.volume
    }
    const range = maxHigh - minLow || 1
    maxVol = maxVol || 1

    let candleProgress = 0
    let fastMaProgress = 0
    let slowMaProgress = 0
    let volProgress = 0
    let rafId = 0

    function sizeCanvas(w, h) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    function drawSmaLine(period, color, exactCount, slotWidth, priceToY) {
      const visibleCount = Math.min(candles.length, Math.ceil(exactCount))
      if (visibleCount < 2) return

      ctx.save()
      ctx.strokeStyle = color
      ctx.lineWidth = 1.5
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()

      let windowSum = 0
      for (let i = 0; i < visibleCount; i++) {
        const t = Math.min(1, exactCount - i)
        const curClose = candles[i].open + (candles[i].close - candles[i].open) * t
        windowSum += curClose
        if (i >= period) {
          windowSum -= candles[i - period].close
        }
        const winLen = Math.min(i + 1, period)
        const smaY = priceToY(windowSum / winLen)
        const cx = (i + 0.5) * slotWidth
        if (i === 0) ctx.moveTo(cx, smaY)
        else ctx.lineTo(cx, smaY)
      }
      ctx.stroke()
      ctx.restore()
    }

    function drawFrame(cProg, fastProg, slowProg, vProg) {
      ctx.clearRect(0, 0, width, height)

      // Subtle horizon hairline matching test-omni2 Hero proportion
      const horizonY = Math.floor(height * 0.58) + 0.5
      ctx.strokeStyle = HORIZON_COLOR
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(0, horizonY)
      ctx.lineTo(width, horizonY)
      ctx.stroke()

      const reflectDepth = Math.max(20, Math.round(height * 0.032))
      const volMaxH = Math.max(56, Math.round(height * 0.12))
      const volBaseline = height - reflectDepth

      const padTop = Math.max(88, Math.round(height * 0.12))
      const padBottom = reflectDepth + volMaxH + Math.max(18, Math.round(height * 0.025))
      const plotH = Math.max(1, height - padTop - padBottom)
      const priceToY = (p) => padTop + (1 - (p - minLow) / range) * plotH

      const slotWidth = width / candles.length
      const bodyWidth = Math.max(6, Math.min(11, Math.round(slotWidth * 0.78)))

      // Render both moving averages underneath the candles with staggered start/finish
      if (slowProg > 0) {
        drawSmaLine(SMA_SLOW_PERIOD, SMA_SLOW_COLOR, slowProg * candles.length, slotWidth, priceToY)
      }
      if (fastProg > 0) {
        drawSmaLine(SMA_FAST_PERIOD, SMA_FAST_COLOR, fastProg * candles.length, slotWidth, priceToY)
      }

      const exactCount = cProg * candles.length
      const visibleCount = Math.min(candles.length, Math.ceil(exactCount))

      ctx.save()
      ctx.filter = BG_BLUR

      for (let i = 0; i < visibleCount; i++) {
        const c = candles[i]
        const t = Math.min(1, exactCount - i)
        if (t <= 0) continue

        const curClose = c.open + (c.close - c.open) * t
        const curHigh = c.open + (c.high - c.open) * t
        const curLow = c.open + (c.low - c.open) * t

        const cx = Math.floor((i + 0.5) * slotWidth) + 0.5
        const left = Math.round(cx - bodyWidth / 2) + 0.5
        const w = Math.max(3, Math.round(bodyWidth) - 1)

        // Draw wick first so the bearish #0d0f0f body masks the inner wick cleanly
        ctx.strokeStyle = WICK_COLOR
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(cx, priceToY(curHigh))
        ctx.lineTo(cx, priceToY(curLow))
        ctx.stroke()

        const yOpen = priceToY(c.open)
        const yClose = priceToY(curClose)
        const snappedTop = Math.round(Math.min(yOpen, yClose)) + 0.5
        const snappedH = Math.max(2, Math.round(Math.abs(yClose - yOpen)))

        ctx.fillStyle = c.bullish ? BULL_BODY_COLOR : BEAR_BODY_COLOR
        ctx.fillRect(left, snappedTop, w, snappedH)
        ctx.strokeStyle = BODY_BORDER_COLOR
        ctx.lineWidth = 1
        ctx.strokeRect(left, snappedTop, w, snappedH)
      }

      const volBars = []

      if (vProg > 0) {
        for (let i = 0; i < candles.length; i++) {
          const c = candles[i]
          const normVol = c.volume / maxVol
          // Tall bars lead; smaller bars follow with subtle chaotic stagger and slightly gentler speed
          const start = clamp((1 - normVol) * 0.36 + c.volJitter, 0, 0.44)
          const dur = 0.52 + (1 - normVol) * 0.16
          const localT = clamp((vProg - start) / dur, 0, 1)
          if (localT <= 0) continue

          const barH = Math.round(normVol * volMaxH * easeOutCubic(localT))
          if (barH < 1) continue

          const cx = Math.floor((i + 0.5) * slotWidth) + 0.5
          const left = Math.round(cx - bodyWidth / 2) + 0.5
          const w = Math.max(3, Math.round(bodyWidth) - 1)
          const top = Math.round(volBaseline - barH) + 0.5

          ctx.fillStyle = c.bullish ? BULL_BODY_COLOR : BEAR_BODY_COLOR
          ctx.fillRect(left, top, w, barH)
          ctx.strokeStyle = BODY_BORDER_COLOR
          ctx.lineWidth = 1
          ctx.strokeRect(left, top, w, barH)

          volBars.push({ left, w, barH, bullish: c.bullish })
        }
      }

      ctx.restore()

      if (vProg > 0) {
        // Gentle base softening so upward bars visually touch the waterline
        const fadeTop = volBaseline - Math.round(volMaxH * 0.25)
        const fadeGrad = ctx.createLinearGradient(0, fadeTop, 0, volBaseline)
        fadeGrad.addColorStop(0, 'rgba(13, 15, 15, 0)')
        fadeGrad.addColorStop(1, 'rgba(13, 15, 15, 0.18)')
        ctx.fillStyle = fadeGrad
        ctx.fillRect(0, fadeTop, width, volBaseline - fadeTop)

        // Obsidian waterline across the hero floor
        const waterGrad = ctx.createLinearGradient(0, 0, width, 0)
        waterGrad.addColorStop(0, 'rgba(237, 232, 223, 0.03)')
        waterGrad.addColorStop(0.5, 'rgba(237, 232, 223, 0.16)')
        waterGrad.addColorStop(1, 'rgba(237, 232, 223, 0.03)')
        ctx.strokeStyle = waterGrad
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(0, volBaseline + 0.5)
        ctx.lineTo(width, volBaseline + 0.5)
        ctx.stroke()

        // Stroke-free atmospheric light shafts descending from each bar
        const reflectTop = volBaseline + 2
        ctx.save()
        ctx.filter = REFLECT_BLUR
        for (const bar of volBars) {
          const reflectH = Math.min(reflectDepth - 4, Math.round(bar.barH * 0.42))
          if (reflectH < 2) continue

          if (bar.bullish) {
            const shaftGrad = ctx.createLinearGradient(0, reflectTop, 0, reflectTop + reflectH)
            shaftGrad.addColorStop(0, 'rgba(237, 232, 223, 0.24)')
            shaftGrad.addColorStop(0.38, 'rgba(237, 232, 223, 0.075)')
            shaftGrad.addColorStop(1, 'rgba(237, 232, 223, 0)')
            ctx.fillStyle = shaftGrad
            ctx.fillRect(bar.left, reflectTop, bar.w, reflectH)
          } else {
            const innerGrad = ctx.createLinearGradient(0, reflectTop, 0, reflectTop + reflectH)
            innerGrad.addColorStop(0, 'rgba(237, 232, 223, 0.07)')
            innerGrad.addColorStop(0.45, 'rgba(237, 232, 223, 0.02)')
            innerGrad.addColorStop(1, 'rgba(237, 232, 223, 0)')
            ctx.fillStyle = innerGrad
            ctx.fillRect(bar.left, reflectTop, bar.w, reflectH)

            const edgeGrad = ctx.createLinearGradient(0, reflectTop, 0, reflectTop + reflectH)
            edgeGrad.addColorStop(0, 'rgba(237, 232, 223, 0.15)')
            edgeGrad.addColorStop(0.4, 'rgba(237, 232, 223, 0.04)')
            edgeGrad.addColorStop(1, 'rgba(237, 232, 223, 0)')
            ctx.fillStyle = edgeGrad
            ctx.fillRect(bar.left, reflectTop, 1, reflectH)
            ctx.fillRect(bar.left + bar.w - 1, reflectTop, 1, reflectH)
          }
        }
        ctx.restore()

        // Horizontal dark ripple bands slicing through the reflection like still water
        const rippleFractions = [0.14, 0.32, 0.54, 0.78]
        for (let idx = 0; idx < rippleFractions.length; idx++) {
          const y = volBaseline + Math.max(2, Math.round(reflectDepth * rippleFractions[idx]))
          if (y >= height - 2) break
          const t = idx / (rippleFractions.length - 1)
          const alpha = 0.28 + t * 0.5
          const bandH = 1 + t * 1.2
          ctx.fillStyle = `rgba(13, 15, 15, ${alpha.toFixed(2)})`
          ctx.fillRect(0, y, width, bandH)
        }

        // Bottom safety fade into #0d0f0f before the carousel edge
        const bottomFadeTop = height - Math.round(reflectDepth * 0.55)
        const bottomFadeGrad = ctx.createLinearGradient(0, bottomFadeTop, 0, height)
        bottomFadeGrad.addColorStop(0, 'rgba(13, 15, 15, 0)')
        bottomFadeGrad.addColorStop(1, 'rgba(13, 15, 15, 1)')
        ctx.fillStyle = bottomFadeGrad
        ctx.fillRect(0, bottomFadeTop, width, height - bottomFadeTop)
      }
    }

    sizeCanvas(width, height)

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion) {
      candleProgress = 1
      fastMaProgress = 1
      slowMaProgress = 1
      volProgress = 1
      drawFrame(1, 1, 1, 1)
    } else {
      const startTime = performance.now()
      const totalDuration = DRAW_DURATION_MS + VOL_DURATION_MS
      const animate = (now) => {
        const elapsed = now - startTime
        const cRaw = Math.min(elapsed / DRAW_DURATION_MS, 1)
        const fastRaw = clamp((elapsed - DRAW_DURATION_MS * 0.25) / (DRAW_DURATION_MS * 0.77), 0, 1)
        const slowRaw = clamp((elapsed - DRAW_DURATION_MS * 0.36) / (DRAW_DURATION_MS * 0.82), 0, 1)

        candleProgress = easeOutCubic(cRaw)
        fastMaProgress = easeOutCubic(fastRaw)
        slowMaProgress = easeOutCubic(slowRaw)
        volProgress = elapsed > DRAW_DURATION_MS
          ? Math.min((elapsed - DRAW_DURATION_MS) / VOL_DURATION_MS, 1)
          : 0

        drawFrame(candleProgress, fastMaProgress, slowMaProgress, volProgress)

        if (elapsed < totalDuration) {
          rafId = requestAnimationFrame(animate)
        }
      }
      rafId = requestAnimationFrame(animate)
    }

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      const nextW = entry.contentRect.width
      const nextH = entry.contentRect.height
      if (nextW <= 0 || nextH <= 0) return
      width = nextW
      height = nextH
      sizeCanvas(width, height)
      drawFrame(candleProgress, fastMaProgress, slowMaProgress, volProgress)
    })
    observer.observe(section)

    return () => {
      cancelAnimationFrame(rafId)
      observer.disconnect()
    }
  }, [])

  return (
    <section
      ref={sectionRef}
      aria-label="SMA Strategy backtester hero"
      className="relative h-svh w-full overflow-hidden bg-[#0d0f0f]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-hidden="true" />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_52%_at_18%_26%,rgba(13,15,15,0.78)_0%,rgba(13,15,15,0.34)_52%,transparent_80%)]"
      />

      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between px-[clamp(20px,4vw,56px)] pt-[clamp(6.5rem,14vh,9.5rem)] pb-[clamp(1.25rem,3vh,2rem)]">
        <div className="max-w-[44rem]">
          <p
            className="hero-fade mb-5 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10px] tracking-[0.22em] uppercase text-[#EDE8DF]/45"
            style={{ '--delay': '140ms' }}
          >
            01 / Welcome to Meridian
          </p>

          <h1 className="pointer-events-auto select-text font-['Archivo','Helvetica_Neue',Arial,sans-serif] font-bold text-[clamp(2.5rem,5.8vw,5.25rem)] leading-[0.96] tracking-[-0.035em] text-[#EDE8DF]">
            <span className="block overflow-hidden pb-[0.06em]">
              <span className="hero-clip block" style={{ '--delay': '220ms' }}>
                SMA Strategy
              </span>
            </span>
            <span className="block overflow-hidden pb-[0.1em]">
              <span className="hero-clip block text-[#EDE8DF]/92" style={{ '--delay': '330ms' }}>
                backtester.
              </span>
            </span>
          </h1>

          <div className="mt-6 flex items-center gap-4 sm:mt-8">
            <span
              aria-hidden="true"
              className="hero-rule block h-px w-12 origin-left bg-[#EDE8DF]/30"
              style={{ '--delay': '520ms' }}
            />
            <p
              className="hero-fade pointer-events-auto select-text flex items-baseline gap-2.5 text-[11px] sm:text-[12px]"
              style={{ '--delay': '640ms' }}
            >
              <span className="font-['Spline_Sans_Mono',ui-monospace,monospace] uppercase tracking-[0.18em] text-[#EDE8DF]/45">
                Designed by
              </span>
              <span className="font-['Archivo',sans-serif] font-medium tracking-[0.14em] text-[#EDE8DF]">
                EskraS
              </span>
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
