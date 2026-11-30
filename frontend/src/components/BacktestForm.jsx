import { useEffect, useRef, useState } from 'react'
import TickerDropdown from './TickerDropdown'

export const TICKER_OPTIONS = [
  { value: 'aapl.us', symbol: 'AAPL', name: 'Apple Inc.' },
  { value: 'msft.us', symbol: 'MSFT', name: 'Microsoft Corp.' },
  { value: 'googl.us', symbol: 'GOOGL', name: 'Alphabet Inc.' },
  { value: 'amzn.us', symbol: 'AMZN', name: 'Amazon.com' },
  { value: 'nvda.us', symbol: 'NVDA', name: 'NVIDIA Corp.' },
  { value: 'spy.us', symbol: 'SPY', name: 'SPDR S&P 500 ETF' },
  { value: 'qqq.us', symbol: 'QQQ', name: 'Invesco QQQ Trust' },
  { value: 'meta.us', symbol: 'META', name: 'Meta Platforms' },
  { value: 'tsla.us', symbol: 'TSLA', name: 'Tesla Inc.' },
  { value: 'jpm.us', symbol: 'JPM', name: 'JPMorgan Chase' },
]

const SMA_PRESETS = [
  { label: '10 / 30', fast: 10, slow: 30 },
  { label: '20 / 50', fast: 20, slow: 50 },
  { label: '50 / 200', fast: 50, slow: 200 },
]

const CAPITAL_PRESETS = [
  { label: '$1K', value: 1000 },
  { label: '$10K', value: 10000 },
  { label: '$50K', value: 50000 },
  { label: '$100K', value: 100000 },
]

const POSITION_STOPS = [5, 25, 50, 100]

const CAPITAL_FMT = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v))
}

function validateInputs(fastRaw, slowRaw, posRaw, capitalRaw) {
  const fast = Number(fastRaw)
  const slow = Number(slowRaw)
  const pos = Number(posRaw)
  const capital = Number(capitalRaw)

  if (capitalRaw === '' || !Number.isFinite(capital) || capital < 100 || capital > 100000000) {
    return 'Initial equity must be between $100 and $100,000,000.'
  }
  if (fastRaw === '' || !Number.isFinite(fast) || !Number.isInteger(fast)) {
    return 'Fast SMA must be a whole number.'
  }
  if (slowRaw === '' || !Number.isFinite(slow) || !Number.isInteger(slow)) {
    return 'Slow SMA must be a whole number.'
  }
  if (fast < 2 || fast > 199) {
    return 'Fast SMA must be between 2 and 199.'
  }
  if (slow < 3 || slow > 200) {
    return 'Slow SMA must be between 3 and 200.'
  }
  if (fast >= slow) {
    return 'Fast SMA must be strictly less than Slow SMA.'
  }
  if (posRaw === '' || !Number.isFinite(pos) || pos < 1 || pos > 100) {
    return 'Position size must be between 1% and 100%.'
  }
  return null
}

/**
 * Meridian monochrome strategy configuration card with custom Initial Equity,
 * SMA window controls, 1:1 pointer-captured position scrubber, and creamy white Run CTA.
 */
export default function BacktestForm({ onRun, loading, externalConfig, onConfigChange }) {
  const [ticker, setTicker] = useState('aapl.us')
  const [initialCapital, setInitialCapital] = useState(10000)
  const [fast, setFast] = useState(20)
  const [slow, setSlow] = useState(50)
  const [positionPct, setPositionPct] = useState(50)
  const [isScrubbing, setIsScrubbing] = useState(false)

  const sliderTrackRef = useRef(null)

  useEffect(() => {
    if (!externalConfig) return
    if (externalConfig.ticker !== undefined) setTicker(externalConfig.ticker)
    if (externalConfig.initial_capital !== undefined) {
      setInitialCapital(externalConfig.initial_capital)
    }
    if (externalConfig.fast !== undefined) setFast(externalConfig.fast)
    if (externalConfig.slow !== undefined) setSlow(externalConfig.slow)
    if (externalConfig.position_pct !== undefined) setPositionPct(externalConfig.position_pct)
  }, [
    externalConfig?.ticker,
    externalConfig?.initial_capital,
    externalConfig?.fast,
    externalConfig?.slow,
    externalConfig?.position_pct,
    externalConfig?._ts,
  ])

  function emitChange(next) {
    onConfigChange?.({
      ticker: next.ticker ?? ticker,
      initial_capital: next.initial_capital ?? initialCapital,
      fast: next.fast ?? fast,
      slow: next.slow ?? slow,
      position_pct: next.position_pct ?? positionPct,
    })
  }

  const validationError = validateInputs(fast, slow, positionPct, initialCapital)
  const numericFast = Number(fast)
  const numericSlow = Number(slow)
  const numericPos = Number.isFinite(Number(positionPct))
    ? clamp(Number(positionPct), 1, 100)
    : 5
  const numericCapital = Number.isFinite(Number(initialCapital)) ? Number(initialCapital) : 10000
  const sliderRatio = ((numericPos - 1) / 99) * 100
  const selectedMeta = TICKER_OPTIONS.find((item) => item.value === ticker) || TICKER_OPTIONS[0]

  function updateTicker(nextTicker) {
    setTicker(nextTicker)
    emitChange({ ticker: nextTicker })
  }

  function updateCapital(nextCapital) {
    setInitialCapital(nextCapital)
    emitChange({ initial_capital: nextCapital })
  }

  function updateFast(nextFast) {
    setFast(nextFast)
    emitChange({ fast: nextFast })
  }

  function updateSlow(nextSlow) {
    setSlow(nextSlow)
    emitChange({ slow: nextSlow })
  }

  function updatePosition(nextPos) {
    setPositionPct(nextPos)
    emitChange({ position_pct: nextPos })
  }

  function stepFast(delta) {
    const base = Number.isFinite(numericFast) ? numericFast : 20
    updateFast(clamp(Math.round(base + delta), 2, 199))
  }

  function stepSlow(delta) {
    const base = Number.isFinite(numericSlow) ? numericSlow : 50
    updateSlow(clamp(Math.round(base + delta), 3, 200))
  }

  function applySmaPreset(presetFast, presetSlow) {
    setFast(presetFast)
    setSlow(presetSlow)
    emitChange({ fast: presetFast, slow: presetSlow })
  }

  function updatePosFromPointer(clientX) {
    const track = sliderTrackRef.current
    if (!track) return
    const rect = track.getBoundingClientRect()
    const ratio = clamp((clientX - rect.left) / Math.max(rect.width, 1), 0, 1)
    const nextVal = clamp(Math.round(1 + ratio * 99), 1, 100)
    updatePosition(nextVal)
  }

  function handleSliderPointerDown(e) {
    if (loading || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setIsScrubbing(true)
    updatePosFromPointer(e.clientX)
  }

  function handleSliderPointerMove(e) {
    if (!isScrubbing || loading) return
    updatePosFromPointer(e.clientX)
  }

  function handleSliderPointerUp(e) {
    if (!isScrubbing) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    setIsScrubbing(false)
  }

  function handleSliderKeyDown(e) {
    if (loading) return
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault()
      updatePosition(clamp(Math.round(numericPos + (e.shiftKey ? 5 : 1)), 1, 100))
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault()
      updatePosition(clamp(Math.round(numericPos - (e.shiftKey ? 5 : 1)), 1, 100))
    }
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (loading || validationError) return
    onRun({
      ticker,
      fast: Number(fast),
      slow: Number(slow),
      commission_pct: 0.05,
      position_pct: Number(positionPct),
      initial_capital: Number(initialCapital),
    })
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="meridian-card flex h-full flex-col justify-between rounded-[20px] border border-[#EDE8DF]/12 border-t-[#EDE8DF]/22 bg-[#141818]/95 p-5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)]"
    >
      <div>
        {/* Card Header */}
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-['Archivo','Helvetica_Neue',Arial,sans-serif] text-[15px] font-semibold tracking-[-0.015em] text-[#EDE8DF]">
            Configure Strategy
          </h3>
          <span className="rounded-full border border-[#EDE8DF]/12 bg-[#0d0f0f] px-2.5 py-1 text-[11px] font-medium text-[#EDE8DF]/65">
            Long Only
          </span>
        </div>

        {/* Recessed Well 1: Instrument */}
        <div className="mt-3.5 rounded-[14px] border border-[#EDE8DF]/10 bg-[#0d0f0f] px-3.5 py-2.5 transition-colors duration-200 focus-within:border-[#EDE8DF]/30 hover:border-[#EDE8DF]/20">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="bt-ticker" className="text-[11px] font-medium text-[#EDE8DF]/50">
              Ticker
            </label>
            <span className="font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10.5px] text-[#EDE8DF]/75">
              {selectedMeta.symbol} · US Daily
            </span>
          </div>
          <div className="mt-1">
            <TickerDropdown
              id="bt-ticker"
              options={TICKER_OPTIONS}
              value={ticker}
              disabled={loading}
              variant="well"
              ariaLabel="Ticker"
              onChange={updateTicker}
            />
          </div>
        </div>

        {/* Recessed Well 2: Initial Equity */}
        <div className="mt-2.5 rounded-[14px] border border-[#EDE8DF]/10 bg-[#0d0f0f] p-3 transition-colors duration-200 focus-within:border-[#EDE8DF]/30 hover:border-[#EDE8DF]/20">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="bt-capital" className="text-[11px] font-medium text-[#EDE8DF]/50">
              Initial Equity
            </label>
            <div className="flex items-center gap-1" role="group" aria-label="Initial equity presets">
              {CAPITAL_PRESETS.map((preset) => {
                const active = Number(initialCapital) === preset.value
                return (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={loading}
                    data-cursor="hover"
                    aria-pressed={active}
                    onClick={() => updateCapital(preset.value)}
                    className={`cursor-pointer rounded-full px-2 py-0.5 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10px] tabular-nums transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-45 ${
                      active
                        ? 'bg-[#EDE8DF]/18 text-[#EDE8DF]'
                        : 'text-[#EDE8DF]/45 hover:bg-[#EDE8DF]/[0.07] hover:text-[#EDE8DF]/85'
                    }`}
                  >
                    {preset.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-1.5 flex items-center gap-1.5 rounded-[10px] border border-[#EDE8DF]/10 bg-[#141818]/90 px-3 py-1.5 focus-within:border-[#EDE8DF]/30">
            <span className="font-['Spline_Sans_Mono',ui-monospace,monospace] text-[13px] text-[#EDE8DF]/50">
              $
            </span>
            <input
              id="bt-capital"
              type="number"
              min={100}
              max={100000000}
              step={100}
              value={initialCapital}
              disabled={loading}
              onChange={(e) => {
                const val = e.target.value
                updateCapital(val === '' ? '' : Number(val))
              }}
              className="no-spinner w-full bg-transparent font-['Spline_Sans_Mono',ui-monospace,monospace] text-[14px] font-medium tabular-nums text-[#EDE8DF] focus:outline-none disabled:opacity-50"
            />
            <span className="font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10.5px] text-[#EDE8DF]/40">
              USD
            </span>
          </div>
        </div>

        {/* Recessed Well 3: Moving Averages */}
        <div className="mt-2.5 rounded-[14px] border border-[#EDE8DF]/10 bg-[#0d0f0f] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#EDE8DF]/50">Moving Averages</span>
            <div className="flex items-center gap-1" role="group" aria-label="SMA presets">
              {SMA_PRESETS.map((preset) => {
                const active = numericFast === preset.fast && numericSlow === preset.slow
                return (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={loading}
                    data-cursor="hover"
                    aria-pressed={active}
                    onClick={() => applySmaPreset(preset.fast, preset.slow)}
                    className={`cursor-pointer rounded-full px-2.5 py-0.5 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10.5px] tabular-nums transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-45 ${
                      active
                        ? 'bg-[#EDE8DF]/18 text-[#EDE8DF]'
                        : 'text-[#EDE8DF]/45 hover:bg-[#EDE8DF]/[0.07] hover:text-[#EDE8DF]/85'
                    }`}
                  >
                    {preset.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2.5">
            <div className="rounded-[10px] border border-[#EDE8DF]/10 bg-[#141818]/90 px-2.5 py-2 transition-colors duration-200 focus-within:border-[#EDE8DF]/30">
              <label htmlFor="bt-fast" className="block text-[10.5px] text-[#EDE8DF]/50">
                Fast SMA
              </label>
              <div className="mt-1 flex items-center justify-between gap-1">
                <button
                  type="button"
                  disabled={loading || numericFast <= 2}
                  onClick={() => stepFast(-1)}
                  aria-label="Decrease Fast SMA"
                  data-cursor="hover"
                  className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#EDE8DF]/[0.08] text-[#EDE8DF]/75 transition-[background-color,color,transform] duration-150 hover:bg-[#EDE8DF]/[0.16] hover:text-[#EDE8DF] active:scale-[0.94] disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                    <path d="M2.5 6H9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                  </svg>
                </button>
                <input
                  id="bt-fast"
                  type="number"
                  min={2}
                  max={199}
                  step={1}
                  value={fast}
                  disabled={loading}
                  onChange={(e) => {
                    const val = e.target.value
                    updateFast(val === '' ? '' : Number(val))
                  }}
                  className="no-spinner w-full bg-transparent text-center font-['Spline_Sans_Mono',ui-monospace,monospace] text-[14px] font-medium tabular-nums text-[#EDE8DF] focus:outline-none disabled:opacity-50"
                />
                <button
                  type="button"
                  disabled={loading || numericFast >= 199}
                  onClick={() => stepFast(1)}
                  aria-label="Increase Fast SMA"
                  data-cursor="hover"
                  className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#EDE8DF]/[0.08] text-[#EDE8DF]/75 transition-[background-color,color,transform] duration-150 hover:bg-[#EDE8DF]/[0.16] hover:text-[#EDE8DF] active:scale-[0.94] disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                    <path d="M6 2.5V9.5M2.5 6H9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="rounded-[10px] border border-[#EDE8DF]/10 bg-[#141818]/90 px-2.5 py-2 transition-colors duration-200 focus-within:border-[#EDE8DF]/30">
              <label htmlFor="bt-slow" className="block text-[10.5px] text-[#EDE8DF]/50">
                Slow SMA
              </label>
              <div className="mt-1 flex items-center justify-between gap-1">
                <button
                  type="button"
                  disabled={loading || numericSlow <= 3}
                  onClick={() => stepSlow(-1)}
                  aria-label="Decrease Slow SMA"
                  data-cursor="hover"
                  className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#EDE8DF]/[0.08] text-[#EDE8DF]/75 transition-[background-color,color,transform] duration-150 hover:bg-[#EDE8DF]/[0.16] hover:text-[#EDE8DF] active:scale-[0.94] disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                    <path d="M2.5 6H9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                  </svg>
                </button>
                <input
                  id="bt-slow"
                  type="number"
                  min={3}
                  max={200}
                  step={1}
                  value={slow}
                  disabled={loading}
                  onChange={(e) => {
                    const val = e.target.value
                    updateSlow(val === '' ? '' : Number(val))
                  }}
                  className="no-spinner w-full bg-transparent text-center font-['Spline_Sans_Mono',ui-monospace,monospace] text-[14px] font-medium tabular-nums text-[#EDE8DF] focus:outline-none disabled:opacity-50"
                />
                <button
                  type="button"
                  disabled={loading || numericSlow >= 200}
                  onClick={() => stepSlow(1)}
                  aria-label="Increase Slow SMA"
                  data-cursor="hover"
                  className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#EDE8DF]/[0.08] text-[#EDE8DF]/75 transition-[background-color,color,transform] duration-150 hover:bg-[#EDE8DF]/[0.16] hover:text-[#EDE8DF] active:scale-[0.94] disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                    <path d="M6 2.5V9.5M2.5 6H9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Recessed Well 4: Position Sizing */}
        <div className="mt-2.5 rounded-[14px] border border-[#EDE8DF]/10 bg-[#0d0f0f] p-3">
          <div className="flex items-center justify-between gap-2">
            <label
              id="bt-position-label"
              htmlFor="bt-position"
              className="text-[11px] font-medium text-[#EDE8DF]/50"
            >
              Position Size
            </label>
            <div className="flex items-center gap-1 rounded-[8px] border border-[#EDE8DF]/12 bg-[#141818] px-2 py-0.5 focus-within:border-[#EDE8DF]/30">
              <input
                id="bt-position"
                type="number"
                min={1}
                max={100}
                step={1}
                value={positionPct}
                disabled={loading}
                onChange={(e) => {
                  const val = e.target.value
                  updatePosition(val === '' ? '' : Number(val))
                }}
                className="no-spinner w-9 bg-transparent text-right font-['Spline_Sans_Mono',ui-monospace,monospace] text-[13px] font-medium tabular-nums text-[#EDE8DF] focus:outline-none disabled:opacity-50"
              />
              <span className="font-['Spline_Sans_Mono',ui-monospace,monospace] text-[11px] text-[#EDE8DF]/45">
                %
              </span>
            </div>
          </div>

          <div
            ref={sliderTrackRef}
            role="slider"
            tabIndex={loading ? -1 : 0}
            aria-labelledby="bt-position-label"
            aria-valuemin={1}
            aria-valuemax={100}
            aria-valuenow={numericPos}
            data-cursor="hover"
            onPointerDown={handleSliderPointerDown}
            onPointerMove={handleSliderPointerMove}
            onPointerUp={handleSliderPointerUp}
            onPointerCancel={handleSliderPointerUp}
            onKeyDown={handleSliderKeyDown}
            className="relative mt-1.5 flex h-7 w-full cursor-pointer touch-none items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EDE8DF]"
          >
            <div className="relative h-[4px] w-full overflow-hidden rounded-full bg-[#EDE8DF]/14">
              <div
                className={`h-full rounded-full bg-[#EDE8DF] ${
                  isScrubbing ? '' : 'transition-[width] duration-150 ease-out'
                }`}
                style={{ width: `${sliderRatio}%` }}
              />
            </div>
            <span
              aria-hidden="true"
              className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#EDE8DF] shadow-[0_2px_8px_rgba(0,0,0,0.65)] ${
                isScrubbing
                  ? 'scale-125'
                  : 'scale-100 transition-[left,transform] duration-150 ease-out'
              }`}
              style={{ left: `${sliderRatio}%` }}
            />
          </div>

          <div className="mt-1 grid grid-cols-4 gap-1.5">
            {POSITION_STOPS.map((stop) => {
              const active = Number(positionPct) === stop
              return (
                <button
                  key={stop}
                  type="button"
                  disabled={loading}
                  data-cursor="hover"
                  onClick={() => updatePosition(stop)}
                  className={`cursor-pointer rounded-full border py-1 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10.5px] tabular-nums transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-40 ${
                    active
                      ? 'border-[#EDE8DF]/35 bg-[#EDE8DF]/14 text-[#EDE8DF]'
                      : 'border-[#EDE8DF]/10 bg-[#141818]/75 text-[#EDE8DF]/50 hover:border-[#EDE8DF]/22 hover:text-[#EDE8DF]/90'
                  }`}
                >
                  {stop}%
                </button>
              )
            })}
          </div>
        </div>

        {/* Inline Validation */}
        {validationError && (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 rounded-[12px] border border-[#E28A8A]/35 bg-[#E28A8A]/10 px-3 py-2 text-[11.5px] text-[#E28A8A]"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.3" />
              <path d="M8 4.75V8.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="8" cy="11.25" r="0.85" fill="currentColor" />
            </svg>
            <span>{validationError}</span>
          </div>
        )}
      </div>

      {/* Footer Rules + Creamy White CTA */}
      <div className="mt-3.5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[#EDE8DF]/45">
          <span className="tabular-nums">{CAPITAL_FMT.format(numericCapital)} capital</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">0.05% fee</span>
          <span aria-hidden="true">·</span>
          <span>Next-day open</span>
        </div>

        <button
          type="submit"
          disabled={loading || Boolean(validationError)}
          data-cursor="hover"
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#EDE8DF] px-5 py-3 font-['Archivo','Helvetica_Neue',Arial,sans-serif] text-[14px] font-semibold tracking-[-0.01em] text-[#0d0f0f] shadow-[0_10px_28px_-10px_rgba(237,232,223,0.3)] transition-[background-color,opacity,transform] duration-150 ease-out hover:bg-[#EDE8DF]/90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
        >
          {loading ? (
            <>
              <svg
                width="15"
                height="15"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
                className="animate-spin"
              >
                <circle
                  cx="8"
                  cy="8"
                  r="6"
                  stroke="currentColor"
                  strokeOpacity="0.25"
                  strokeWidth="2"
                />
                <path
                  d="M14 8a6 6 0 0 0-6-6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              <span>Running backtest…</span>
            </>
          ) : (
            <span>Run Backtest</span>
          )}
        </button>
      </div>
    </form>
  )
}
