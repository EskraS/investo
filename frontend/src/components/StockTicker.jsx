import { useEffect, useRef, useState } from 'react'
import { fetchQuotes } from '../api'

const FALLBACK_STOCKS = [
  {
    id: '01',
    value: 'aapl.us',
    symbol: 'AAPL',
    name: 'Apple Inc.',
    price: 228.45,
    change: 1.42,
    low: 224.8,
    high: 229.6,
    spark: [0.18, 0.31, 0.27, 0.48, 0.55, 0.52, 0.78, 0.91],
  },
  {
    id: '02',
    value: 'msft.us',
    symbol: 'MSFT',
    name: 'Microsoft Corp.',
    price: 426.18,
    change: 0.86,
    low: 421.1,
    high: 428.0,
    spark: [0.24, 0.21, 0.39, 0.44, 0.62, 0.58, 0.72, 0.84],
  },
  {
    id: '03',
    value: 'nvda.us',
    symbol: 'NVDA',
    name: 'NVIDIA Corp.',
    price: 138.9,
    change: 3.15,
    low: 133.4,
    high: 139.8,
    spark: [0.1, 0.22, 0.36, 0.41, 0.64, 0.71, 0.86, 0.98],
  },
  {
    id: '04',
    value: 'googl.us',
    symbol: 'GOOGL',
    name: 'Alphabet Inc.',
    price: 174.32,
    change: -0.64,
    low: 173.5,
    high: 177.2,
    spark: [0.85, 0.79, 0.82, 0.64, 0.58, 0.49, 0.41, 0.26],
  },
  {
    id: '05',
    value: 'amzn.us',
    symbol: 'AMZN',
    name: 'Amazon.com',
    price: 207.12,
    change: 1.18,
    low: 203.9,
    high: 208.1,
    spark: [0.2, 0.34, 0.3, 0.5, 0.61, 0.74, 0.69, 0.88],
  },
  {
    id: '06',
    value: 'meta.us',
    symbol: 'META',
    name: 'Meta Platforms',
    price: 589.4,
    change: -1.05,
    low: 586.8,
    high: 598.4,
    spark: [0.92, 0.84, 0.72, 0.76, 0.56, 0.44, 0.37, 0.2],
  },
  {
    id: '07',
    value: 'tsla.us',
    symbol: 'TSLA',
    name: 'Tesla Inc.',
    price: 342.65,
    change: 2.74,
    low: 332.1,
    high: 344.9,
    spark: [0.14, 0.19, 0.45, 0.38, 0.67, 0.79, 0.84, 0.94],
  },
  {
    id: '08',
    value: 'jpm.us',
    symbol: 'JPM',
    name: 'JPMorgan Chase',
    price: 241.08,
    change: -0.38,
    low: 240.1,
    high: 243.6,
    spark: [0.74, 0.78, 0.68, 0.59, 0.62, 0.49, 0.38, 0.31],
  },
  {
    id: '09',
    value: 'qqq.us',
    symbol: 'QQQ',
    name: 'Invesco QQQ Trust',
    price: 508.2,
    change: 0.74,
    low: 504.1,
    high: 510.5,
    spark: [0.28, 0.36, 0.42, 0.39, 0.54, 0.66, 0.71, 0.79],
  },
  {
    id: '10',
    value: 'spy.us',
    symbol: 'SPY',
    name: 'SPDR S&P 500 ETF',
    price: 596.75,
    change: 0.91,
    low: 591.2,
    high: 597.8,
    spark: [0.22, 0.3, 0.44, 0.41, 0.59, 0.68, 0.77, 0.86],
  },
]

const FILTERS = [
  { id: 'all', label: 'ALL' },
  { id: 'up', label: '▲ UP' },
  { id: 'down', label: '▼ DOWN' },
]

const IDLE_SPEED = -32
const SPARK_W = 64
const SPARK_H = 24
const RULER_TICKS = [0, 0.25, 0.5, 0.75, 1]
const PINNED_STORAGE_KEY = 'meridian:pinned-stocks'
const VALID_SYMBOLS = new Set(FALLBACK_STOCKS.map((s) => s.symbol))

function loadPinnedSymbols() {
  try {
    const raw = localStorage.getItem(PINNED_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((s) => VALID_SYMBOLS.has(s)) : []
  } catch {
    return []
  }
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v))
}

function buildSparkPoints(values) {
  const step = SPARK_W / (values.length - 1)
  return values.map((v, idx) => ({
    x: Number((idx * step).toFixed(1)),
    y: Number(((1 - v) * (SPARK_H - 6) + 3).toFixed(1)),
  }))
}

function Sparkline({ values }) {
  const pts = buildSparkPoints(values)
  const poly = pts.map((p) => `${p.x},${p.y}`).join(' ')
  const last = pts[pts.length - 1]
  return (
    <svg
      width={SPARK_W}
      height={SPARK_H}
      viewBox={`0 0 ${SPARK_W} ${SPARK_H}`}
      fill="none"
      aria-hidden="true"
      className="shrink-0 opacity-75 transition-opacity duration-300 group-hover:opacity-100"
    >
      <polyline
        points={poly}
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r="2" fill="currentColor" />
    </svg>
  )
}

function StockCard({
  stock,
  isActive,
  isDimmed,
  duplicate = false,
  onSelect,
  onHoverChange,
  onCardClickCheck,
}) {
  const up = stock.change >= 0
  const inverted = isActive

  return (
    <button
      type="button"
      tabIndex={duplicate ? -1 : undefined}
      aria-pressed={!duplicate ? isActive : undefined}
      onClick={() => {
        if (!onCardClickCheck()) return
        onSelect(stock.symbol)
      }}
      onMouseEnter={() => onHoverChange(stock.symbol)}
      onMouseLeave={() => onHoverChange(null)}
      onFocus={() => onHoverChange(stock.symbol)}
      onBlur={() => onHoverChange(null)}
      className={`group relative w-[236px] sm:w-[264px] shrink-0 overflow-hidden border-r border-[#0d0f0f]/15 px-5 py-5 text-left transition-opacity duration-300 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0d0f0f] ${isDimmed ? 'opacity-25' : 'opacity-100'
        }`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 origin-bottom bg-[#0d0f0f] transition-transform duration-[420ms] ease-[cubic-bezier(0.165,0.84,0.44,1)] ${inverted ? 'scale-y-100' : 'scale-y-0 group-hover:scale-y-100'
          }`}
      />

      <div
        className={`relative z-10 transition-colors duration-300 ${inverted ? 'text-[#EDE8DF]' : 'text-[#0d0f0f] group-hover:text-[#EDE8DF]'
          }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10px] tracking-[0.18em] opacity-45">
            {stock.id}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10px] tracking-[0.08em] tabular-nums transition-colors duration-300 ${up
              ? inverted
                ? 'bg-[#EDE8DF] text-[#0d0f0f]'
                : 'bg-[#0d0f0f] text-[#EDE8DF] group-hover:bg-[#EDE8DF] group-hover:text-[#0d0f0f]'
              : inverted
                ? 'border border-[#EDE8DF] text-[#EDE8DF]'
                : 'border border-[#0d0f0f] text-[#0d0f0f] group-hover:border-[#EDE8DF] group-hover:text-[#EDE8DF]'
              }`}
          >
            <span aria-hidden="true" className="text-[8px] leading-none">
              {up ? '▲' : '▼'}
            </span>
            <span>{Math.abs(stock.change).toFixed(2)}%</span>
          </span>
        </div>

        <div className="mt-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="font-['Archivo','Helvetica_Neue',Arial,sans-serif] text-[1.7rem] font-bold leading-none tracking-[-0.035em]">
              {stock.symbol}
            </div>
            <div className="mt-1.5 truncate font-['Spline_Sans_Mono',ui-monospace,monospace] text-[9.5px] uppercase tracking-[0.16em] opacity-50">
              {stock.name}
            </div>
          </div>
          <Sparkline values={stock.spark} />
        </div>

        <div
          className={`mt-5 flex items-baseline justify-between border-t pt-3 transition-colors duration-300 ${inverted
            ? 'border-[#EDE8DF]/15'
            : 'border-[#0d0f0f]/15 group-hover:border-[#EDE8DF]/15'
            }`}
        >
          <span className="font-['Archivo','Helvetica_Neue',Arial,sans-serif] text-[1.15rem] font-semibold tabular-nums tracking-[-0.02em]">
            {stock.price.toFixed(2)}
          </span>
          <span className="font-['Spline_Sans_Mono',ui-monospace,monospace] text-[9.5px] uppercase tracking-[0.18em] opacity-45">
            USD
          </span>
        </div>
      </div>
    </button>
  )
}

export default function StockTicker({ onBacktestTicker }) {
  const railRef = useRef(null)
  const trackRef = useRef(null)
  const physicsRef = useRef({
    offset: 0,
    velocity: IDLE_SPEED,
    skew: 0,
    dragging: false,
    captured: false,
    hovering: false,
    pointerId: null,
    lastPointerX: 0,
    dragDistance: 0,
    wasDrag: false,
    lastMoveTime: 0,
  })

  const [stocks, setStocks] = useState(FALLBACK_STOCKS)
  const [filter, setFilter] = useState('all')
  const [pinnedSymbols, setPinnedSymbols] = useState(loadPinnedSymbols)
  const [hoveredSymbol, setHoveredSymbol] = useState(null)
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchQuotes()
      .then((res) => {
        if (!cancelled && Array.isArray(res?.quotes) && res.quotes.length > 0) {
          setStocks(res.quotes)
        }
      })
      .catch(() => {
        // Keep fallback quotes when backend is offline
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(pinnedSymbols))
    } catch {
      // ignore storage quota/privacy-mode errors
    }
  }, [pinnedSymbols])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReducedMotion(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    const track = trackRef.current
    if (!track) return

    if (reducedMotion) {
      track.style.transform = ''
      return
    }

    let rafId = 0
    let prev = performance.now()

    const tick = (now) => {
      const dt = Math.min((now - prev) / 1000, 0.05)
      prev = now

      const p = physicsRef.current
      if (!p.dragging) {
        const targetVel = p.hovering ? 0 : IDLE_SPEED
        const blend = 1 - Math.exp(-8 * dt)
        if (Math.abs(p.velocity) > 120) {
          p.velocity *= Math.pow(0.06, dt)
        } else {
          p.velocity += (targetVel - p.velocity) * blend
        }
        p.offset += p.velocity * dt
      }

      const half = track.scrollWidth / 2
      if (half > 0) {
        while (p.offset <= -half) p.offset += half
        while (p.offset > 0) p.offset -= half
      }

      const targetSkew = clamp(p.velocity * 0.0022, -2.2, 2.2)
      p.skew += (targetSkew - p.skew) * (1 - Math.exp(-12 * dt))

      track.style.transform = `translate3d(${p.offset.toFixed(2)}px, 0, 0) skewX(${p.skew.toFixed(3)}deg)`
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [reducedMotion])

  function handlePointerDown(e) {
    if (reducedMotion || e.button !== 0) return
    const p = physicsRef.current
    p.dragging = true
    p.captured = false
    p.pointerId = e.pointerId
    p.lastPointerX = e.clientX
    p.dragDistance = 0
    p.wasDrag = false
    p.lastMoveTime = performance.now()
    p.velocity = 0
  }

  function handlePointerMove(e) {
    const p = physicsRef.current
    if (!p.dragging || e.pointerId !== p.pointerId) return
    const now = performance.now()
    const dx = e.clientX - p.lastPointerX
    const dt = Math.max((now - p.lastMoveTime) / 1000, 0.004)
    p.lastPointerX = e.clientX
    p.lastMoveTime = now
    p.dragDistance += Math.abs(dx)
    if (p.dragDistance >= 6) p.wasDrag = true

    if (!p.captured && p.dragDistance > 5 && railRef.current) {
      railRef.current.setPointerCapture(e.pointerId)
      p.captured = true
    }

    p.offset += dx
    p.velocity = clamp(dx / dt, -1400, 1400)
  }

  function handlePointerUp(e) {
    const p = physicsRef.current
    if (!p.dragging || e.pointerId !== p.pointerId) return
    p.dragging = false
    if (p.captured && railRef.current?.hasPointerCapture(e.pointerId)) {
      railRef.current.releasePointerCapture(e.pointerId)
    }
    p.captured = false
    p.pointerId = null
    setTimeout(() => {
      p.wasDrag = false
    }, 0)
  }

  function matchesFilter(stock) {
    if (filter === 'up') return stock.change >= 0
    if (filter === 'down') return stock.change < 0
    return true
  }

  function togglePin(symbol) {
    setPinnedSymbols((prev) =>
      prev.includes(symbol) ? prev.filter((s) => s !== symbol) : [...prev, symbol]
    )
  }

  const activeSymbol = hoveredSymbol || pinnedSymbols[pinnedSymbols.length - 1]
  const activeStock = stocks.find((s) => s.symbol === activeSymbol) || stocks[0]
  const activeUp = activeStock.change >= 0
  const rangeSpan = activeStock.high - activeStock.low || 1
  const rangePct = clamp(((activeStock.price - activeStock.low) / rangeSpan) * 100, 0, 100)

  return (
    <section
      aria-label="Market instruments carousel"
      data-cursor-surface="light"
      className="relative w-full select-none overflow-hidden border-y border-[#0d0f0f]/15 bg-[#EDE8DF] text-[#0d0f0f]"
    >
      <div className="flex items-center justify-end border-b border-[#0d0f0f]/15 px-[clamp(20px,4vw,56px)] py-3">
        <div className="flex items-center gap-1" role="group" aria-label="Filter stocks by direction">
          {FILTERS.map((item) => {
            const active = filter === item.id
            return (
              <button
                key={item.id}
                type="button"
                data-cursor="hover"
                aria-pressed={active}
                onClick={() => setFilter(item.id)}
                className={`px-2.5 py-1 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10px] tracking-[0.14em] uppercase transition-colors duration-200 ${active
                  ? 'bg-[#0d0f0f] text-[#EDE8DF]'
                  : 'border border-[#0d0f0f]/20 text-[#0d0f0f]/70 hover:border-[#0d0f0f] hover:text-[#0d0f0f]'
                  }`}
              >
                {item.label}
              </button>
            )
          })}
        </div>
      </div>

      <div
        ref={railRef}
        data-cursor="drag"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onMouseEnter={() => {
          physicsRef.current.hovering = true
        }}
        onMouseLeave={() => {
          physicsRef.current.hovering = false
        }}
        className={reducedMotion ? 'overflow-x-auto' : 'overflow-hidden touch-pan-y'}
      >
        <div ref={trackRef} className="flex w-max">
          <div className="flex shrink-0">
            {stocks.map((stock) => (
              <StockCard
                key={stock.symbol}
                stock={stock}
                isActive={pinnedSymbols.includes(stock.symbol)}
                isDimmed={!matchesFilter(stock)}
                onSelect={togglePin}
                onHoverChange={setHoveredSymbol}
                onCardClickCheck={() => !physicsRef.current.wasDrag}
              />
            ))}
          </div>
          {!reducedMotion && (
            <div className="flex shrink-0" aria-hidden="true">
              {stocks.map((stock) => (
                <StockCard
                  key={`dup-${stock.symbol}`}
                  stock={stock}
                  isActive={pinnedSymbols.includes(stock.symbol)}
                  isDimmed={!matchesFilter(stock)}
                  duplicate
                  onSelect={togglePin}
                  onHoverChange={setHoveredSymbol}
                  onCardClickCheck={() => !physicsRef.current.wasDrag}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#0d0f0f]/15 px-[clamp(20px,4vw,56px)] py-2.5 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10px] uppercase tracking-[0.16em] text-[#0d0f0f]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
          <span className="text-[#0d0f0f]/55">
            INSPECTING · <strong className="font-medium text-[#0d0f0f]">{activeStock.symbol}</strong> ({activeStock.name})
          </span>
          <span className="font-medium">{activeStock.price.toFixed(2)} USD</span>
          <span className={activeUp ? 'text-[#0d0f0f]' : 'text-[#0d0f0f]/60'}>
            <span aria-hidden="true">{activeUp ? '▲' : '▼'}</span>{' '}
            {Math.abs(activeStock.change).toFixed(2)}%
          </span>
          {onBacktestTicker && activeStock.value && (
            <button
              type="button"
              data-cursor="hover"
              onClick={() => onBacktestTicker(activeStock.value)}
              className="cursor-pointer border border-[#0d0f0f]/30 px-2.5 py-0.5 text-[9.5px] font-medium text-[#0d0f0f] transition-colors duration-150 hover:bg-[#0d0f0f] hover:text-[#EDE8DF]"
            >
              Backtest {activeStock.symbol} →
            </button>
          )}
        </div>

        <div className="ml-auto flex items-center gap-2.5 tabular-nums text-[#0d0f0f]/65">
          <span>LOW {activeStock.low.toFixed(2)}</span>
          <div className="relative h-3 w-28 sm:w-36" aria-hidden="true">
            <div className="absolute top-1/2 left-0 right-0 h-px -translate-y-1/2 bg-[#0d0f0f]/25" />
            {RULER_TICKS.map((pos) => (
              <span
                key={pos}
                className="absolute top-1/2 h-1.5 w-px -translate-y-1/2 bg-[#0d0f0f]/35"
                style={{ left: `${pos * 100}%` }}
              />
            ))}
            <span
              className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0d0f0f] transition-[left] duration-300 ease-[cubic-bezier(0.165,0.84,0.44,1)]"
              style={{ left: `${rangePct.toFixed(1)}%` }}
            />
          </div>
          <span>HIGH {activeStock.high.toFixed(2)}</span>
        </div>
      </div>
    </section>
  )
}
