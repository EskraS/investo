import { useEffect, useRef, useState } from 'react'
import signatureSvg from '../../svgs/signature.svg'

const STRUCTURE_POINTS = 180
const PROFILE_BUCKETS = 128

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v))
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3)
}

function buildMarketStructureData(count) {
  const rng = mulberry32(0x4d455232)
  // Bottom-to-top growth structure with choppy consolidation and sharp drawdowns
  const waypoints = [
    [0.0, 0.08],
    [0.12, 0.26],
    [0.19, 0.16],
    [0.32, 0.48],
    [0.41, 0.22],
    [0.54, 0.62],
    [0.62, 0.56],
    [0.7, 0.31],
    [0.83, 0.78],
    [0.9, 0.71],
    [1.0, 0.94],
  ]

  const values = []
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1)
    let base = waypoints[waypoints.length - 1][1]
    for (let w = 1; w < waypoints.length; w++) {
      const [t0, y0] = waypoints[w - 1]
      const [t1, y1] = waypoints[w]
      if (t <= t1) {
        const local = (t - t0) / (t1 - t0)
        base = y0 + (y1 - y0) * local
        break
      }
    }
    const chop = (rng() - 0.5) * 0.075
    const micro = Math.sin(i * 0.72) * 0.018
    values.push(clamp(base + chop + micro, 0.03, 0.97))
  }
  return values
}

function buildVolumeProfile(buckets) {
  const rng = mulberry32(0x564f4c50)
  const widths = []
  let sum = 0

  for (let i = 0; i < buckets; i++) {
    const u = i / (buckets - 1)
    // Centered Gaussian distribution with realistic institutional volume ribs
    const gaussian = Math.exp(-Math.pow((u - 0.5) / 0.21, 2)) * 0.86
    const cluster = Math.exp(-Math.pow((u - 0.44) / 0.08, 2)) * 0.14
    const noise = (rng() - 0.5) * 0.18 * (0.35 + gaussian)
    const val = clamp(gaussian + cluster + noise, 0.02, 1)
    widths.push(val)
    sum += val
  }

  // Compute 68% Value Area (VAH / VAL) expanding outward from the Point of Control
  let pocIdx = 0
  for (let i = 1; i < widths.length; i++) {
    if (widths[i] > widths[pocIdx]) pocIdx = i
  }

  let lowIdx = pocIdx
  let highIdx = pocIdx
  let areaSum = widths[pocIdx]
  const target = sum * 0.68

  while (areaSum < target && (lowIdx > 0 || highIdx < widths.length - 1)) {
    const upVal = lowIdx > 0 ? widths[lowIdx - 1] : -1
    const downVal = highIdx < widths.length - 1 ? widths[highIdx + 1] : -1
    if (upVal >= downVal) {
      lowIdx--
      areaSum += widths[lowIdx]
    } else {
      highIdx++
      areaSum += widths[highIdx]
    }
  }

  return { widths, vahIdx: lowIdx, valIdx: highIdx }
}

const PILLARS = [
  {
    id: 'thesis',
    code: '01',
    label: 'THESIS',
    headline: 'Built for people who test before they size.',
    body: 'Most strategies look clean in hindsight and break on the first real drawdown. Meridian strips away noise so you see where an edge survives and where it bleeds.',
    metaLeft: 'FOCUS: SIGNAL PURITY',
    metaRight: 'HORIZON: DAILY BARS',
  },
  {
    id: 'engine',
    code: '02',
    label: 'ENGINE',
    headline: 'Transparent math. Zero black-box claims.',
    body: 'Crafted by EskraS around simple moving average crossovers, percentage-of-equity sizing, and strict execution rules. Every fill and exit stays auditable.',
    metaLeft: 'SIZING: % OF EQUITY',
    metaRight: 'CACHE: LOCAL SQLITE',
  },
  {
    id: 'risk',
    code: '03',
    label: 'RISK',
    headline: 'Drawdown is the price of staying in the game.',
    body: 'Returns are only half the ledger. Every run pairs equity curves with trade markers and drawdown depth so risk is measured before capital is committed.',
    metaLeft: 'METRIC: MAX DRAWDOWN',
    metaRight: 'OUTPUT: TRADE LEDGER',
  },
]

export default function AboutSection({ onApplyPositionPct }) {
  const sectionRef = useRef(null)
  const stageRef = useRef(null)
  const canvasRef = useRef(null)
  const aboutLabelRef = useRef(null)
  const dossierRef = useRef(null)
  const quoteRef = useRef(null)
  const highlightRectRef = useRef(null)
  const highlightTextRef = useRef(null)
  const sliderTrackRef = useRef(null)

  const [activePillar, setActivePillar] = useState(0)
  const [riskPct, setRiskPct] = useState(5.0)
  const [isScrubbing, setIsScrubbing] = useState(false)
  const [pointerGlow, setPointerGlow] = useState({ x: 50, y: 50, active: false })

  useEffect(() => {
    const section = sectionRef.current
    const stage = stageRef.current
    const canvas = canvasRef.current
    if (!section || !stage || !canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const structureData = buildMarketStructureData(STRUCTURE_POINTS)
    const { widths: vpWidths, vahIdx, valIdx } = buildVolumeProfile(PROFILE_BUCKETS)

    let width = stage.clientWidth || window.innerWidth
    let height = stage.clientHeight || window.innerHeight
    let targetScrollProg = 0
    let smoothScrollProg = 0
    let volProfileProg = 0
    let volTarget = 0
    let rafId = 0

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    function sizeCanvas(w, h) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    function measureScrollProgress() {
      const rect = section.getBoundingClientRect()
      const scrollable = Math.max(1, section.offsetHeight - stage.offsetHeight)
      return clamp(-rect.top / scrollable, 0, 1)
    }

    function drawScene(lineProg, vpProg) {
      ctx.clearRect(0, 0, width, height)

      const isDesktop = width >= 1024
      const chartLeft = isDesktop ? Math.round(clamp(width * 0.03, 20, 56)) : 0
      const chartWidth = isDesktop ? Math.round(width * 0.5) : width
      const padTop = Math.max(108, Math.round(height * 0.16))
      const padBottom = Math.max(56, Math.round(height * 0.1))
      const plotH = Math.max(1, height - padTop - padBottom)
      const horizonY = padTop + plotH * 0.56

      // 1. Volume profile indicator (left side, BEHIND the chart line)
      // Uniform solid color left-to-right; vertical distinction: dark tails, light 68% Gaussian Value Area
      if (vpProg > 0.001) {
        const maxProfileW = Math.round(chartWidth * 0.42)
        const rowStep = plotH / vpWidths.length
        const barH = Math.max(1.2, rowStep * 0.68)

        ctx.save()
        for (let i = 0; i < vpWidths.length; i++) {
          const y = padTop + i * rowStep
          const barW = vpWidths[i] * maxProfileW * vpProg
          if (barW < 0.8) continue

          const inValueArea = i >= vahIdx && i <= valIdx
          ctx.fillStyle = inValueArea
            ? 'rgba(237, 232, 223, 0.28)'
            : 'rgba(237, 232, 223, 0.09)'
          ctx.fillRect(chartLeft, y, barW, barH)
        }

        // Thin Value Area High & Value Area Low lines extending left to right (no titles)
        const vahY = Math.floor(padTop + vahIdx * rowStep) + 0.5
        const valY = Math.floor(padTop + (valIdx + 1) * rowStep) + 0.5
        const lineEndX = chartLeft + chartWidth * vpProg

        ctx.strokeStyle = 'rgba(237, 232, 223, 0.18)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(chartLeft, vahY)
        ctx.lineTo(lineEndX, vahY)
        ctx.moveTo(chartLeft, valY)
        ctx.lineTo(lineEndX, valY)
        ctx.stroke()
        ctx.restore()
      }

      // Subtle horizon reference hairline across chart stage
      ctx.save()
      ctx.strokeStyle = 'rgba(237, 232, 223, 0.07)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(chartLeft, Math.floor(horizonY) + 0.5)
      ctx.lineTo(chartLeft + chartWidth, Math.floor(horizonY) + 0.5)
      ctx.stroke()
      ctx.restore()

      // Map structure points (bottom-to-top growth)
      const points = structureData.map((v, idx) => ({
        x: chartLeft + (idx / (structureData.length - 1)) * chartWidth,
        y: padTop + (1 - v) * plotH,
      }))

      const exactIdx = lineProg * (points.length - 1)
      const wholeCount = Math.floor(exactIdx)
      const frac = exactIdx - wholeCount

      const drawPoints = points.slice(0, wholeCount + 1)
      if (wholeCount < points.length - 1 && frac > 0) {
        const p0 = points[wholeCount]
        const p1 = points[wholeCount + 1]
        drawPoints.push({
          x: p0.x + (p1.x - p0.x) * frac,
          y: p0.y + (p1.y - p0.y) * frac,
        })
      }

      if (drawPoints.length >= 2) {
        // 2. Mirrored, blurred, slightly offset background trendline
        ctx.save()
        ctx.filter = 'blur(3px)'
        ctx.globalAlpha = 0.16
        ctx.strokeStyle = '#EDE8DF'
        ctx.lineWidth = 1.6
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.beginPath()
        const offsetX = 16
        const offsetY = 12
        for (let i = 0; i < drawPoints.length; i++) {
          const pt = drawPoints[i]
          const rx = pt.x + offsetX
          const ry = horizonY + (horizonY - pt.y) * 0.34 + offsetY
          if (i === 0) ctx.moveTo(rx, ry)
          else ctx.lineTo(rx, ry)
        }
        ctx.stroke()
        ctx.restore()

        // 3. Front crisp market structure line
        ctx.save()
        ctx.strokeStyle = '#EDE8DF'
        ctx.lineWidth = 1.6
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.beginPath()
        for (let i = 0; i < drawPoints.length; i++) {
          const pt = drawPoints[i]
          if (i === 0) ctx.moveTo(pt.x, pt.y)
          else ctx.lineTo(pt.x, pt.y)
        }
        ctx.stroke()

        // Subtle live tip marker while drawing
        if (lineProg > 0.01 && lineProg < 0.995) {
          const tip = drawPoints[drawPoints.length - 1]
          ctx.fillStyle = '#EDE8DF'
          ctx.beginPath()
          ctx.arc(tip.x, tip.y, 2.5, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.restore()
      }
    }

    function syncDomProgress(prog) {
      const animProg = clamp(prog / 0.56, 0, 1)
      if (aboutLabelRef.current) {
        const opacity = 0.18 + Math.pow(animProg, 1.1) * 0.82
        const yOffset = (1 - animProg) * 8
        aboutLabelRef.current.style.opacity = opacity.toFixed(3)
        aboutLabelRef.current.style.transform = `translate3d(0, ${yOffset.toFixed(2)}px, 0)`
      }
      if (dossierRef.current) {
        const cardProg = clamp((animProg - 0.08) / 0.72, 0, 1)
        const eased = easeOutCubic(cardProg)
        dossierRef.current.style.opacity = (0.18 + eased * 0.82).toFixed(3)
        dossierRef.current.style.transform = `translate3d(0, ${((1 - eased) * 20).toFixed(2)}px, 0)`
      }
      if (quoteRef.current) {
        const quoteProg = clamp((animProg - 0.35) / 0.45, 0, 1)
        quoteRef.current.style.opacity = easeOutCubic(quoteProg).toFixed(3)
      }
      if (highlightRectRef.current && highlightTextRef.current) {
        if (reducedMotion) {
          highlightRectRef.current.style.transform = 'scaleX(0)'
          highlightRectRef.current.style.opacity = '0'
          highlightTextRef.current.style.color = 'rgba(237, 232, 223, 0.55)'
        } else {
          const hlProg = clamp((prog - 0.72) / 0.24, 0, 1)
          const hlEased = easeOutCubic(hlProg)
          highlightRectRef.current.style.transform = `scaleX(${hlEased.toFixed(4)})`
          highlightRectRef.current.style.opacity = hlEased > 0.01 ? '1' : '0'
          const r = Math.round(237 + (13 - 237) * hlEased)
          const g = Math.round(232 + (15 - 232) * hlEased)
          const b = Math.round(223 + (15 - 223) * hlEased)
          const a = (0.55 + (1 - 0.55) * hlEased).toFixed(3)
          highlightTextRef.current.style.color = `rgba(${r}, ${g}, ${b}, ${a})`
        }
      }
    }

    sizeCanvas(width, height)

    if (reducedMotion) {
      smoothScrollProg = 1
      volProfileProg = 1
      syncDomProgress(1)
      drawScene(1, 1)
    } else {
      targetScrollProg = measureScrollProgress()
      smoothScrollProg = targetScrollProg
      const initAnim = clamp(smoothScrollProg / 0.56, 0, 1)
      if (initAnim >= 0.985) {
        volTarget = 1
        volProfileProg = 1
      }
      syncDomProgress(smoothScrollProg)
      drawScene(initAnim, volProfileProg)

      const onScroll = () => {
        targetScrollProg = measureScrollProgress()
      }
      window.addEventListener('scroll', onScroll, { passive: true })

      let prev = performance.now()

      const tick = (now) => {
        const dt = Math.min((now - prev) / 1000, 0.05)
        prev = now

        const diff = targetScrollProg - smoothScrollProg
        if (Math.abs(diff) > 0.0005) {
          smoothScrollProg += diff * (1 - Math.exp(-10 * dt))
        } else {
          smoothScrollProg = targetScrollProg
        }

        const animProg = clamp(smoothScrollProg / 0.56, 0, 1)

        if (animProg >= 0.985) {
          volTarget = 1
        } else if (animProg < 0.78) {
          volTarget = 0
        }

        const vpDiff = volTarget - volProfileProg
        if (Math.abs(vpDiff) > 0.0005) {
          volProfileProg += vpDiff * (1 - Math.exp(-4.5 * dt))
        } else {
          volProfileProg = volTarget
        }

        syncDomProgress(smoothScrollProg)
        drawScene(animProg, volProfileProg)
        rafId = requestAnimationFrame(tick)
      }

      rafId = requestAnimationFrame(tick)

      const observer = new ResizeObserver((entries) => {
        const entry = entries[0]
        if (!entry) return
        const nextW = entry.contentRect.width
        const nextH = entry.contentRect.height
        if (nextW <= 0 || nextH <= 0) return
        width = nextW
        height = nextH
        sizeCanvas(width, height)
        drawScene(clamp(smoothScrollProg / 0.56, 0, 1), volProfileProg)
      })
      observer.observe(stage)

      return () => {
        cancelAnimationFrame(rafId)
        window.removeEventListener('scroll', onScroll)
        observer.disconnect()
      }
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
      drawScene(1, 1)
    })
    observer.observe(stage)

    return () => observer.disconnect()
  }, [])

  const currentPillar = PILLARS[activePillar]
  const consecutiveBuffer = Math.max(3, Math.floor(15 / riskPct))
  const riskNorm = clamp(((riskPct - 1.0) / 4.0) * 100, 0, 100)

  function updateRiskFromPointer(clientX) {
    const track = sliderTrackRef.current
    if (!track) return
    const rect = track.getBoundingClientRect()
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1)
    const stepped = Math.round((1.0 + ratio * 4.0) * 2) / 2
    setRiskPct(clamp(stepped, 1.0, 5.0))
  }

  function handleSliderPointerDown(e) {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setIsScrubbing(true)
    updateRiskFromPointer(e.clientX)
  }

  function handleSliderPointerMove(e) {
    if (!isScrubbing) return
    updateRiskFromPointer(e.clientX)
  }

  function handleSliderPointerUp(e) {
    if (!isScrubbing) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    setIsScrubbing(false)
  }

  function handleSliderKeyDown(e) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault()
      setRiskPct((v) => clamp(Math.round((v + 0.5) * 2) / 2, 1.0, 5.0))
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault()
      setRiskPct((v) => clamp(Math.round((v - 0.5) * 2) / 2, 1.0, 5.0))
    }
  }

  function handleCardPointerMove(e) {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 100
    const y = ((e.clientY - rect.top) / rect.height) * 100
    setPointerGlow({ x, y, active: true })
  }

  return (
    <section
      ref={sectionRef}
      id="capital"
      aria-label="About Meridian"
      className="relative w-full bg-[#0d0f0f] text-[#EDE8DF]"
      style={{ minHeight: '320vh' }}
    >
      <div
        ref={stageRef}
        className="sticky top-0 flex h-svh w-full flex-col justify-between overflow-hidden px-[clamp(20px,4vw,56px)] pt-[clamp(5.5rem,11vh,7.25rem)] pb-[clamp(1.75rem,4vh,3rem)]"
      >
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        />

        {/* Top Bar: Right reveals 0/2 About Us on scroll */}
        <div className="relative z-20 flex items-center justify-end gap-4">
          <p
            ref={aboutLabelRef}
            className="font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10px] tracking-[0.22em] uppercase text-[#EDE8DF]/45"
            style={{ opacity: 0.18 }}
          >
            0/2 About Us
          </p>
        </div>

        {/* Right Side: Apple-grade Translucent Material Dossier ported to Meridian Monochrome */}
        <div className="relative z-20 my-auto flex w-full flex-col items-end">
          <div
            ref={dossierRef}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={() => setPointerGlow((prev) => ({ ...prev, active: false }))}
            className="apple-dossier relative w-full max-w-[33rem] overflow-hidden rounded-[14px] border border-[#EDE8DF]/12 border-t-[#EDE8DF]/24 bg-[#121515]/78 p-6 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.78)] backdrop-blur-xl backdrop-saturate-[140%] transition-[border-color] duration-300 hover:border-[#EDE8DF]/24 sm:p-8"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 transition-opacity duration-300"
              style={{
                opacity: pointerGlow.active ? 1 : 0,
                background: `radial-gradient(280px circle at ${pointerGlow.x}% ${pointerGlow.y}%, rgba(237, 232, 223, 0.075), transparent 70%)`,
              }}
            />

            {/* Dossier Header Strip */}
            <div className="relative z-10 flex items-center justify-between pb-3 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10px] tracking-[0.18em] uppercase text-[#EDE8DF]/55">
              <span>MERIDIAN / ESKRAS</span>
            </div>
            <div
              aria-hidden="true"
              className="relative z-10 h-px w-full bg-gradient-to-r from-[#EDE8DF]/18 via-[#EDE8DF]/8 to-transparent"
            />

            {/* Apple-style Segmented Tactile Pill */}
            <div
              role="tablist"
              aria-label="Meridian principles"
              className="relative z-10 mt-5 grid grid-cols-3 rounded-[9px] border border-[#EDE8DF]/12 bg-[#0d0f0f]/80 p-1"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-[6px] bg-[#EDE8DF] shadow-[0_2px_8px_rgba(0,0,0,0.45)] transition-transform duration-300 ease-[cubic-bezier(0.165,0.84,0.44,1)]"
                style={{ transform: `translateX(${activePillar * 100}%)` }}
              />
              {PILLARS.map((item, idx) => {
                const active = activePillar === idx
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-cursor="hover"
                    onClick={() => setActivePillar(idx)}
                    className={`relative z-10 rounded-[6px] py-2 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10px] tracking-[0.16em] uppercase transition-[color,transform] duration-150 ease-out active:scale-[0.97] ${
                      active ? 'font-medium text-[#0d0f0f]' : 'text-[#EDE8DF]/65 hover:text-[#EDE8DF]'
                    }`}
                  >
                    {item.code} {item.label}
                  </button>
                )
              })}
            </div>

            {/* Active Pillar Content with optical typography (tight display, natural body tracking) */}
            <div key={currentPillar.id} className="apple-tab-panel relative z-10 mt-6 min-h-[144px]">
              <h2 className="font-['Archivo','Helvetica_Neue',Arial,sans-serif] text-[clamp(1.5rem,2.4vw,1.95rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-[#EDE8DF]">
                {currentPillar.headline}
              </h2>
              <p className="mt-3.5 text-[15px] leading-[1.6] tracking-[0] text-[#EDE8DF]/75">
                {currentPillar.body}
              </p>
            </div>

            {/* Soft-edge Telemetry Metadata */}
            <div className="relative z-10 mt-5">
              <div
                aria-hidden="true"
                className="h-px w-full bg-gradient-to-r from-[#EDE8DF]/14 via-[#EDE8DF]/8 to-transparent"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[9.5px] tracking-[0.16em] uppercase text-[#EDE8DF]/55">
                <span>{currentPillar.metaLeft}</span>
                <span>{currentPillar.metaRight}</span>
              </div>
              <div
                aria-hidden="true"
                className="h-px w-full bg-gradient-to-r from-[#EDE8DF]/14 via-[#EDE8DF]/8 to-transparent"
              />
            </div>

            {/* Custom 1:1 Pointer-Captured Tactile Risk Scrubber */}
            <div className="relative z-10 mt-5">
              <div className="flex items-center justify-between font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10px] tracking-[0.16em] uppercase">
                <span id="risk-dial-label" className="text-[#EDE8DF]/60">
                  RISK PER TRADE
                </span>
                <span className="tabular-nums text-[#EDE8DF]">
                  {riskPct.toFixed(1)}% / {consecutiveBuffer} LOSS BUFFER
                </span>
              </div>

              <div
                ref={sliderTrackRef}
                role="slider"
                tabIndex={0}
                aria-labelledby="risk-dial-label"
                aria-valuemin={1.0}
                aria-valuemax={5.0}
                aria-valuenow={riskPct}
                data-cursor="hover"
                onPointerDown={handleSliderPointerDown}
                onPointerMove={handleSliderPointerMove}
                onPointerUp={handleSliderPointerUp}
                onPointerCancel={handleSliderPointerUp}
                onKeyDown={handleSliderKeyDown}
                className="relative mt-2.5 flex h-7 w-full touch-none items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EDE8DF]"
              >
                <div className="relative h-[3px] w-full overflow-hidden rounded-full bg-[#EDE8DF]/16">
                  <div
                    className={`h-full rounded-full bg-[#EDE8DF] ${
                      isScrubbing ? '' : 'transition-[width] duration-150 ease-out'
                    }`}
                    style={{ width: `${riskNorm}%` }}
                  />
                </div>
                <span
                  aria-hidden="true"
                  className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#EDE8DF] shadow-[0_2px_8px_rgba(0,0,0,0.5)] ${
                    isScrubbing
                      ? 'scale-125'
                      : 'scale-100 transition-[left,transform] duration-200 ease-[cubic-bezier(0.165,0.84,0.44,1)]'
                  }`}
                  style={{ left: `${riskNorm}%` }}
                />
              </div>

              {onApplyPositionPct && (
                <div className="mt-2.5 flex justify-end">
                  <button
                    type="button"
                    data-cursor="hover"
                    onClick={() => onApplyPositionPct(riskPct)}
                    className="cursor-pointer rounded-full border border-[#EDE8DF]/18 px-3 py-1 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[9.5px] tracking-[0.14em] uppercase text-[#EDE8DF]/75 transition-colors duration-150 hover:border-[#EDE8DF]/45 hover:text-[#EDE8DF]"
                  >
                    Apply {riskPct.toFixed(1)}% to backtester →
                  </button>
                </div>
              )}
            </div>
          </div>

          <figure className="mt-5 flex w-full max-w-[36rem] flex-col items-end px-1">
            <blockquote
              ref={quoteRef}
              className="w-full text-left font-['Archivo','Helvetica_Neue',Arial,sans-serif] text-[clamp(1.35rem,1.9vw,1.85rem)] font-medium leading-[1.18] tracking-[-0.02em] text-[#EDE8DF]/55"
              style={{ opacity: 0 }}
            >
              “Markets do not care about your{' '}
              <span data-backtest-source className="relative inline-block">
                <span
                  ref={highlightRectRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-x-[0.2em] -inset-y-[0.06em] origin-center rounded-[5px] bg-[#EDE8DF]"
                  style={{ transform: 'scaleX(0)', opacity: 0 }}
                />
                <span ref={highlightTextRef} className="relative z-10">
                  backtest
                </span>
              </span>
              ,
              <br />
              but you should.”
            </blockquote>
            <div
              role="img"
              aria-label="Founder signature"
              className="mt-2 aspect-[506/282] w-[96px] shrink-0 self-end -rotate-2 bg-[#EDE8DF] opacity-35 sm:w-[116px]"
              style={{
                maskImage: `url(${signatureSvg})`,
                WebkitMaskImage: `url(${signatureSvg})`,
                maskSize: 'contain',
                WebkitMaskSize: 'contain',
                maskRepeat: 'no-repeat',
                WebkitMaskRepeat: 'no-repeat',
                maskPosition: 'center',
                WebkitMaskPosition: 'center',
              }}
            />
          </figure>
        </div>

        <div className="relative z-20 flex items-center justify-between font-['Spline_Sans_Mono',ui-monospace,monospace] text-[9.5px] tracking-[0.18em] uppercase text-[#EDE8DF]/35">
          <span>EQUITY STRUCTURE / VOLUME PROFILE</span>
          <span>SCROLL TO TRACE</span>
        </div>
      </div>
    </section>
  )
}
