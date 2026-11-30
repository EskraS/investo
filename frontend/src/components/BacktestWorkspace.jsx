import { useEffect, useState } from 'react'
import BacktestForm, { TICKER_OPTIONS } from './BacktestForm'
import EquityChart from './EquityChart'
import { MetricsComparisonCard, MetricsKpiGrid } from './MetricsPanel'
import PriceChart from './PriceChart'
import Terminal3DShowcase from './Terminal3DShowcase'
import TickerDropdown from './TickerDropdown'

const TOP_TICKER_PILLS = [
  { value: 'aapl.us', symbol: 'AAPL' },
  { value: 'nvda.us', symbol: 'NVDA' },
  { value: 'msft.us', symbol: 'MSFT' },
  { value: 'spy.us', symbol: 'SPY' },
  { value: 'tsla.us', symbol: 'TSLA' },
]

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview' },
  { id: 'equity', label: 'Equity Curve' },
  { id: 'price', label: 'Price & Signals' },
  { id: 'trades', label: 'Trade Ledger' },
]

const STRATEGY_PRESETS = [
  { id: 'momentum', label: 'Momentum', pair: '10 / 30', fast: 10, slow: 30, position_pct: 25 },
  { id: 'classic', label: 'Classic', pair: '20 / 50', fast: 20, slow: 50, position_pct: 5 },
  { id: 'golden', label: 'Golden', pair: '50 / 200', fast: 50, slow: 200, position_pct: 50 },
]

const USD_FMT = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function formatUsd(val) {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—'
  return USD_FMT.format(val)
}

function formatPrice(val) {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—'
  return `$${val.toFixed(2)}`
}

function formatSignedPct(val) {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—'
  const sign = val > 0 ? '+' : ''
  return `${sign}${val.toFixed(2)}%`
}

function isNetworkErrorMessage(msg) {
  if (!msg) return false
  const lower = String(msg).toLowerCase()
  return (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed') ||
    lower.includes('econnrefused')
  )
}

function NavIcon({ id }) {
  if (id === 'overview') {
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <rect x="2.25" y="2.25" width="4.75" height="4.75" rx="1.25" stroke="currentColor" strokeWidth="1.35" />
        <rect x="9" y="2.25" width="4.75" height="4.75" rx="1.25" stroke="currentColor" strokeWidth="1.35" />
        <rect x="2.25" y="9" width="4.75" height="4.75" rx="1.25" stroke="currentColor" strokeWidth="1.35" />
        <rect x="9" y="9" width="4.75" height="4.75" rx="1.25" stroke="currentColor" strokeWidth="1.35" />
      </svg>
    )
  }
  if (id === 'equity') {
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M2.25 11.75L5.75 8.25L8.75 10.5L13.75 4.25"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  }
  if (id === 'price') {
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M4.5 3.5V12.5M4.5 6H2.75V10H4.5M11.5 2.5V13.5M11.5 5H9.75V10.5H11.5"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  }
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M3 4.5H13M3 8H13M3 11.5H9.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  )
}

function TradeLedgerCard({ trades, maxHeight = 260, allowForcedFilter = false }) {
  const [filter, setFilter] = useState('all')
  const list = Array.isArray(trades) ? trades : []

  const filtered = list.filter((t) => {
    if (filter === 'wins') return t.return_pct > 0
    if (filter === 'losses') return t.return_pct <= 0
    if (filter === 'forced') return Boolean(t.forced_close)
    return true
  })

  const filterTabs = allowForcedFilter
    ? [
        { id: 'all', label: 'All' },
        { id: 'wins', label: 'Wins' },
        { id: 'losses', label: 'Losses' },
        { id: 'forced', label: 'Forced' },
      ]
    : [
        { id: 'all', label: 'All' },
        { id: 'wins', label: 'Wins' },
        { id: 'losses', label: 'Losses' },
      ]

  const winsCount = list.filter((t) => t.return_pct > 0).length

  return (
    <div className="meridian-card flex h-full flex-col rounded-[20px] border border-[#EDE8DF]/12 border-t-[#EDE8DF]/20 bg-[#141818]/95 p-5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.68)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-['Archivo','Helvetica_Neue',Arial,sans-serif] text-[15px] font-semibold tracking-[-0.015em] text-[#EDE8DF]">
            Trade History
          </h3>
          <p className="mt-0.5 text-[11.5px] text-[#EDE8DF]/50 tabular-nums">
            {list.length} closed · {winsCount} profitable
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter trade history"
          className="flex items-center gap-1 rounded-full border border-[#EDE8DF]/10 bg-[#0d0f0f] p-1"
        >
          {filterTabs.map((tab) => {
            const active = filter === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                data-cursor="hover"
                aria-pressed={active}
                onClick={() => setFilter(tab.id)}
                className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium transition-colors duration-150 ${
                  active
                    ? 'bg-[#EDE8DF]/16 text-[#EDE8DF]'
                    : 'text-[#EDE8DF]/45 hover:text-[#EDE8DF]/85'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      <div
        style={{ maxHeight: `${maxHeight}px` }}
        className="meridian-scroll mt-4 overflow-y-auto pr-1"
      >
        <table className="w-full border-collapse text-left text-[12px]">
          <thead className="sticky top-0 z-10 bg-[#141818] text-[11px] font-medium text-[#EDE8DF]/45">
            <tr className="border-b border-[#EDE8DF]/10">
              <th scope="col" className="py-2 pr-3 font-medium">
                #
              </th>
              <th scope="col" className="px-2 py-2 font-medium">
                Entry
              </th>
              <th scope="col" className="px-2 py-2 text-right font-medium">
                Entry $
              </th>
              <th scope="col" className="px-2 py-2 font-medium">
                Exit
              </th>
              <th scope="col" className="px-2 py-2 text-right font-medium">
                Exit $
              </th>
              <th scope="col" className="px-2 py-2 text-right font-medium">
                Return
              </th>
              <th scope="col" className="py-2 pl-2 text-right font-medium">
                Type
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDE8DF]/8 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[11.5px] tabular-nums">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center font-sans text-[12.5px] text-[#EDE8DF]/45">
                  No trades match this filter.
                </td>
              </tr>
            ) : (
              filtered.map((trade, idx) => {
                const win = trade.return_pct > 0
                const loss = trade.return_pct < 0
                return (
                  <tr
                    key={`${trade.entry_date}-${trade.exit_date}-${idx}`}
                    className="transition-colors duration-150 hover:bg-[#EDE8DF]/[0.03]"
                  >
                    <td className="py-2.5 pr-3 text-[#EDE8DF]/35">{idx + 1}</td>
                    <td className="px-2 py-2.5 text-[#EDE8DF]/80">{trade.entry_date}</td>
                    <td className="px-2 py-2.5 text-right text-[#EDE8DF]/65">
                      {formatPrice(trade.entry_price)}
                    </td>
                    <td className="px-2 py-2.5 text-[#EDE8DF]/80">{trade.exit_date}</td>
                    <td className="px-2 py-2.5 text-right text-[#EDE8DF]/65">
                      {formatPrice(trade.exit_price)}
                    </td>
                    <td
                      className={`px-2 py-2.5 text-right font-medium ${
                        win
                          ? 'text-[#EDE8DF]'
                          : loss
                            ? 'text-[#EDE8DF]/50'
                            : 'text-[#EDE8DF]/70'
                      }`}
                    >
                      {formatSignedPct(trade.return_pct)}
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      {trade.forced_close ? (
                        <span className="inline-block rounded-full border border-[#C8B898]/35 bg-[#C8B898]/12 px-2 py-0.5 text-[10px] text-[#C8B898]">
                          Forced
                        </span>
                      ) : (
                        <span className="inline-block rounded-full border border-[#EDE8DF]/12 bg-[#EDE8DF]/[0.05] px-2 py-0.5 text-[10px] text-[#EDE8DF]/65">
                          Signal
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function buildValidRunPayload(cfg) {
  const fast = Number(cfg.fast)
  const slow = Number(cfg.slow)
  const pos = Number(cfg.position_pct)
  const cap = Number(cfg.initial_capital)
  const comm = Number(cfg.commission_pct)
  if (!Number.isInteger(fast) || !Number.isInteger(slow) || fast < 2 || slow > 200 || fast >= slow) {
    return null
  }
  if (!Number.isFinite(pos) || pos < 1 || pos > 100) return null
  if (!Number.isFinite(cap) || cap < 100 || cap > 100000000) return null
  if (!Number.isFinite(comm) || comm < 0 || comm > 1) return null
  if (cfg.start_date && cfg.end_date && cfg.start_date >= cfg.end_date) return null
  return {
    ticker: cfg.ticker,
    fast,
    slow,
    commission_pct: comm,
    position_pct: pos,
    initial_capital: cap,
    start_date: cfg.start_date || null,
    end_date: cfg.end_date || null,
  }
}

/**
 * Framed dark trading terminal aligned with Project Meridian's Obsidian (#0d0f0f)
 * and Creamy White (#EDE8DF) palette, widened by ~3% per side.
 */
export default function BacktestWorkspace({
  result,
  previewResult,
  isPreview,
  error,
  loading,
  tickers = TICKER_OPTIONS,
  externalRunRequest,
  onRun,
}) {
  const tickerList = Array.isArray(tickers) && tickers.length > 0 ? tickers : TICKER_OPTIONS

  const [activeView, setActiveView] = useState('overview')
  const [chartMode, setChartMode] = useState('equity')
  const [syncedConfig, setSyncedConfig] = useState(null)
  const [activeConfig, setActiveConfig] = useState({
    ticker: 'aapl.us',
    initial_capital: 10000,
    commission_pct: 0.05,
    fast: 20,
    slow: 50,
    position_pct: 5,
    start_date: '',
    end_date: '',
  })

  useEffect(() => {
    if (!externalRunRequest) return
    const next = {
      ...activeConfig,
      ...externalRunRequest,
    }
    setActiveConfig(next)
    setSyncedConfig({ ...next, _ts: externalRunRequest._ts || Date.now() })
    const payload = buildValidRunPayload(next)
    if (payload) onRun(payload)
  }, [externalRunRequest?._ts])

  const displayResult = result ?? previewResult

  const latestEq =
    displayResult?.equity_curve?.length > 0
      ? displayResult.equity_curve[displayResult.equity_curve.length - 1]
      : null
  const latestBar =
    displayResult?.price?.length > 0
      ? displayResult.price[displayResult.price.length - 1]
      : null

  const totalRet = displayResult?.metrics?.strategy?.total_return_pct ?? null
  const bhRet = displayResult?.metrics?.buyhold?.total_return_pct ?? null
  const activeTickerMeta =
    tickerList.find((item) => item.value === activeConfig.ticker) || tickerList[0]

  function selectTicker(nextTicker) {
    const next = { ...activeConfig, ticker: nextTicker }
    setActiveConfig(next)
    setSyncedConfig({ ...next, _ts: Date.now() })
    if (!loading) {
      const payload = buildValidRunPayload(next)
      if (payload) onRun(payload)
    }
  }

  function launchStrategyPreset(preset) {
    if (loading) return
    const cap = Number(activeConfig.initial_capital)
    const comm = Number(activeConfig.commission_pct)
    const next = {
      ...activeConfig,
      initial_capital: Number.isFinite(cap) && cap >= 100 && cap <= 100000000 ? cap : 10000,
      commission_pct: Number.isFinite(comm) && comm >= 0 && comm <= 1 ? comm : 0.05,
      fast: preset.fast,
      slow: preset.slow,
      position_pct: preset.position_pct,
    }
    setActiveConfig(next)
    setSyncedConfig({ ...next, _ts: Date.now() })
    const payload = buildValidRunPayload(next)
    if (payload) onRun(payload)
  }

  function handleQuickRefresh() {
    if (loading) return
    const payload = buildValidRunPayload(activeConfig)
    if (payload) onRun(payload)
  }

  function renderHeroCard(height) {
    const showEquity = activeView === 'equity' || (activeView === 'overview' && chartMode === 'equity')
    const heroValue = showEquity ? formatUsd(latestEq?.strategy) : formatPrice(latestBar?.close)
    const heroReturnPositive = totalRet !== null && totalRet >= 0

    return (
      <div className="meridian-card flex h-full flex-col justify-between rounded-[20px] border border-[#EDE8DF]/12 border-t-[#EDE8DF]/20 bg-[#141818]/95 p-5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.68)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[12px] text-[#EDE8DF]/55">
              <span>
                {showEquity
                  ? 'Strategy Equity'
                  : `${displayResult?.ticker?.toUpperCase() || activeTickerMeta.symbol} Close`}
              </span>
              {displayResult && (
                <span className="rounded-full border border-[#EDE8DF]/10 bg-[#0d0f0f] px-2 py-0.5 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10px] text-[#EDE8DF]/65">
                  SMA {displayResult.params?.fast}/{displayResult.params?.slow}
                </span>
              )}
            </div>

            <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
              <span className="font-['Archivo','Helvetica_Neue',Arial,sans-serif] text-[2rem] font-semibold leading-none tracking-[-0.03em] tabular-nums text-[#EDE8DF]">
                {heroValue}
              </span>
              {totalRet !== null && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[11px] font-medium tabular-nums ${
                    heroReturnPositive
                      ? 'bg-[#EDE8DF] text-[#0d0f0f]'
                      : 'border border-[#EDE8DF]/25 bg-transparent text-[#EDE8DF]/75'
                  }`}
                >
                  <span aria-hidden="true">{heroReturnPositive ? '↗' : '↘'}</span>
                  <span>{formatSignedPct(totalRet)}</span>
                </span>
              )}
            </div>

            <div className="mt-1.5 text-[11.5px] text-[#EDE8DF]/45 tabular-nums">
              {bhRet !== null
                ? `Buy & Hold benchmark ${formatSignedPct(bhRet)} · ${formatUsd(latestEq?.buyhold)}`
                : 'Run simulation to compare against Buy & Hold'}
            </div>
          </div>

          {activeView === 'overview' && (
            <div
              role="tablist"
              aria-label="Chart view"
              className="relative grid grid-cols-2 rounded-full border border-[#EDE8DF]/10 bg-[#0d0f0f] p-1"
            >
              <span
                aria-hidden="true"
                className="apple-seg-thumb pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/2)] rounded-full bg-[#EDE8DF]/16 transition-transform duration-200 ease-out"
                style={{
                  transform: chartMode === 'equity' ? 'translateX(0%)' : 'translateX(100%)',
                }}
              />
              <button
                type="button"
                role="tab"
                aria-selected={chartMode === 'equity'}
                data-cursor="hover"
                onClick={() => setChartMode('equity')}
                className={`relative z-10 cursor-pointer rounded-full px-3.5 py-1 text-[11.5px] font-medium transition-colors duration-150 ${
                  chartMode === 'equity'
                    ? 'text-[#EDE8DF]'
                    : 'text-[#EDE8DF]/45 hover:text-[#EDE8DF]/85'
                }`}
              >
                Equity
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={chartMode === 'price'}
                data-cursor="hover"
                onClick={() => setChartMode('price')}
                className={`relative z-10 cursor-pointer rounded-full px-3.5 py-1 text-[11.5px] font-medium transition-colors duration-150 ${
                  chartMode === 'price'
                    ? 'text-[#EDE8DF]'
                    : 'text-[#EDE8DF]/45 hover:text-[#EDE8DF]/85'
                }`}
              >
                Price
              </button>
            </div>
          )}
        </div>

        <div className="mt-4">
          {displayResult ? (
            showEquity ? (
              <EquityChart data={displayResult.equity_curve} height={height} />
            ) : (
              <PriceChart
                price={displayResult.price}
                trades={displayResult.trades}
                params={displayResult.params}
                sma={displayResult.sma}
                height={height}
              />
            )
          ) : (
            <div
              style={{ height: `${height + 28}px` }}
              className="flex flex-col items-center justify-center rounded-[12px] border border-[#EDE8DF]/10 bg-[#0d0f0f]/80 px-6 text-center"
            >
              <p className="text-[13.5px] font-medium text-[#EDE8DF]/80">
                {loading ? 'Running simulation…' : 'Simulation unavailable'}
              </p>
              <p className="mt-1 text-[12px] text-[#EDE8DF]/45">
                Check parameters or start the FastAPI server and retry.
              </p>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <section
      id="method"
      aria-label="Strategy Backtester"
      className="relative w-full overflow-x-clip border-t border-[#EDE8DF]/10 bg-[#0d0f0f] px-[clamp(10px,1.2vw,20px)] py-[clamp(4rem,8vh,6.5rem)] text-[#EDE8DF]"
    >
      {/* Subtle Warm Bone Halo behind the App Window */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 h-[640px] w-[1120px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-55 blur-[130px]"
        style={{
          background:
            'radial-gradient(circle at 35% 45%, rgba(237, 232, 223, 0.065), transparent 60%), radial-gradient(circle at 75% 55%, rgba(237, 232, 223, 0.045), transparent 60%)',
        }}
      />

      <div className="relative z-10 mx-auto w-full max-w-[1540px]">
        {/* Section Eyebrow */}
        <div className="flex items-center justify-between gap-4 px-1 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10px] tracking-[0.22em] uppercase">
          <p className="text-[#EDE8DF]/45">03 / STRATEGY BACKTESTER</p>
          <p className="text-[#EDE8DF]/85">0/3 Backtest</p>
        </div>

        {/* Crisp Editorial Heading */}
        <div className="mt-4 px-1">
          <h2 className="font-['Archivo','Helvetica_Neue',Arial,sans-serif] text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-[#EDE8DF]">
            Try our{' '}
            <span data-backtest-target className="relative inline-block">
              <span
                data-backtest-target-rect
                aria-hidden="true"
                className="pointer-events-none absolute -inset-x-[0.18em] -inset-y-[0.06em] origin-center rounded-[5px] bg-[#EDE8DF]"
                style={{ transform: 'scaleX(0)', opacity: 0 }}
              />
              <span data-backtest-target-text className="relative z-10">
                backtest
              </span>
            </span>
          </h2>
        </div>

        {/* Scroll-Driven 3D-to-2D Hardware Display Showcase */}
        <Terminal3DShowcase address="meridian.app/backtest">
          <div className="meridian-app-shell flex flex-col bg-[#0b0d0d] xl:min-h-[760px] xl:flex-row">
          {/* Left Navigation Rail */}
          <aside className="flex shrink-0 flex-col justify-between border-b border-[#EDE8DF]/10 bg-[#0e1111] p-4 xl:w-[224px] xl:border-r xl:border-b-0">
            <div>
              {/* Brand Mark */}
              <div className="flex items-center justify-between gap-2 px-1.5 py-1">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#EDE8DF]/25 bg-[#EDE8DF]/12 text-[#EDE8DF]">
                    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path
                        d="M2.5 11.5L6 8L9 10.25L13.5 4.5"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                  <div>
                    <div className="font-['Archivo','Helvetica_Neue',Arial,sans-serif] text-[13.5px] font-semibold leading-none tracking-[-0.01em] text-[#EDE8DF]">
                      Meridian
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-[#EDE8DF]/45">Backtest Lab</div>
                  </div>
                </div>
              </div>

              {/* Main Menu */}
              <div className="mt-5">
                <div className="hidden px-2.5 text-[10.5px] font-medium text-[#EDE8DF]/40 xl:block">
                  Main Menu
                </div>
                <nav
                  aria-label="Backtester views"
                  className="mt-1.5 flex flex-row gap-1.5 overflow-x-auto pb-1 xl:flex-col xl:gap-1 xl:overflow-visible xl:pb-0"
                >
                  {NAV_ITEMS.map((item) => {
                    const active = activeView === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-cursor="hover"
                        aria-current={active ? 'page' : undefined}
                        onClick={() => setActiveView(item.id)}
                        className={`flex shrink-0 cursor-pointer items-center gap-2.5 rounded-[11px] border px-3 py-2 text-[12.5px] font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.98] ${
                          active
                            ? 'border-[#EDE8DF]/18 bg-[#EDE8DF]/[0.09] text-[#EDE8DF] shadow-[inset_0_1px_0_rgba(237,232,223,0.08)]'
                            : 'border-transparent text-[#EDE8DF]/50 hover:bg-[#EDE8DF]/[0.04] hover:text-[#EDE8DF]/90'
                        }`}
                      >
                        <span className={active ? 'text-[#EDE8DF]' : 'text-current'}>
                          <NavIcon id={item.id} />
                        </span>
                        <span>{item.label}</span>
                      </button>
                    )
                  })}
                </nav>
              </div>

              {/* Quick Strategy Presets */}
              <div className="mt-6 hidden xl:block">
                <div className="px-2.5 text-[10.5px] font-medium text-[#EDE8DF]/40">
                  Strategies
                </div>
                <div className="mt-2 flex flex-col gap-1">
                  {STRATEGY_PRESETS.map((preset) => {
                    const isSelected =
                      Number(activeConfig.fast) === preset.fast &&
                      Number(activeConfig.slow) === preset.slow
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={loading}
                        data-cursor="hover"
                        onClick={() => launchStrategyPreset(preset)}
                        className={`flex cursor-pointer items-center justify-between rounded-[11px] border px-3 py-2 text-left text-[12px] transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 ${
                          isSelected
                            ? 'border-[#EDE8DF]/22 bg-[#EDE8DF]/[0.08] text-[#EDE8DF]'
                            : 'border-transparent text-[#EDE8DF]/55 hover:bg-[#EDE8DF]/[0.04] hover:text-[#EDE8DF]'
                        }`}
                      >
                        <span className="font-medium">{preset.label}</span>
                        <span className="font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10.5px] text-[#EDE8DF]/45 tabular-nums">
                          {preset.pair}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Bottom Engine Status Pill */}
            <div className="mt-6 hidden rounded-[14px] border border-[#EDE8DF]/10 bg-[#141818] p-3 xl:block">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-[#EDE8DF]/80">SMA Engine</span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    loading
                      ? 'bg-[#C8B898]'
                      : isPreview
                        ? 'bg-[#EDE8DF]/40'
                        : error
                          ? 'bg-[#E28A8A]'
                          : 'bg-[#EDE8DF]'
                  }`}
                  aria-hidden="true"
                />
              </div>
              <div className="mt-1 text-[10.5px] text-[#EDE8DF]/45">
                10Y Daily · Long Only · 5 bps fee
              </div>
            </div>
          </aside>

          {/* Right Main Canvas */}
          <div className="min-w-0 flex-1 bg-[#101313]">
            {/* Top App Bar */}
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDE8DF]/10 px-5 py-3.5">
              {/* Clickable Ticker Pill Bar */}
              <div className="flex flex-wrap items-center gap-2">
                {TOP_TICKER_PILLS.map((pill) => {
                  const active = activeConfig.ticker === pill.value
                  return (
                    <button
                      key={pill.value}
                      type="button"
                      disabled={loading}
                      data-cursor="hover"
                      aria-pressed={active}
                      onClick={() => selectTicker(pill.value)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11.5px] font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 ${
                        active
                          ? 'border-[#EDE8DF]/35 bg-[#EDE8DF]/12 text-[#EDE8DF] shadow-[0_2px_10px_rgba(0,0,0,0.35)]'
                          : 'border-[#EDE8DF]/10 bg-[#141818] text-[#EDE8DF]/55 hover:border-[#EDE8DF]/22 hover:text-[#EDE8DF]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          active ? 'bg-[#EDE8DF]' : 'bg-[#EDE8DF]/25'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{pill.symbol}</span>
                    </button>
                  )
                })}

                {/* All 10 Symbols Selector Pill */}
                <TickerDropdown
                  options={tickerList}
                  value={activeConfig.ticker}
                  disabled={loading}
                  variant="pill"
                  ariaLabel="All supported tickers"
                  onChange={selectTicker}
                />
              </div>

              {/* Status Badge + Quick Re-Run Button */}
              <div className="flex items-center gap-2.5">
                {loading ? (
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#C8B898]/30 bg-[#C8B898]/12 px-3 py-1 text-[11px] font-medium text-[#C8B898]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#C8B898]" aria-hidden="true" />
                    <span>Running…</span>
                  </span>
                ) : isPreview ? (
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#EDE8DF]/12 bg-[#141818] px-3 py-1 text-[11px] font-medium text-[#EDE8DF]/65">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#EDE8DF]/45" aria-hidden="true" />
                    <span>Preview Mode</span>
                  </span>
                ) : result ? (
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#EDE8DF]/30 bg-[#EDE8DF]/12 px-3 py-1 text-[11px] font-medium text-[#EDE8DF]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#EDE8DF]" aria-hidden="true" />
                    <span>Live API</span>
                  </span>
                ) : null}

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleQuickRefresh}
                  title="Re-run current backtest"
                  aria-label="Re-run current backtest"
                  data-cursor="hover"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#EDE8DF]/12 bg-[#141818] text-[#EDE8DF]/75 transition-[background-color,border-color,color,transform] duration-150 hover:border-[#EDE8DF]/25 hover:text-[#EDE8DF] active:scale-[0.94] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                    className={loading ? 'animate-spin' : ''}
                  >
                    <path
                      d="M13.25 8A5.25 5.25 0 1 1 11.71 4.29L13.5 6"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M13.5 3V6H10.5"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>
            </header>

            {/* Main Bento Body */}
            <div className="space-y-5 p-5">
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-[16px] border border-[#E28A8A]/35 bg-[#E28A8A]/10 px-4 py-3 text-[#E28A8A]"
                >
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 18 18"
                    fill="none"
                    aria-hidden="true"
                    className="mt-0.5 shrink-0"
                  >
                    <circle cx="9" cy="9" r="7.25" stroke="currentColor" strokeWidth="1.4" />
                    <path d="M9 5.25V9.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    <circle cx="9" cy="12.5" r="0.9" fill="currentColor" />
                  </svg>
                  <div className="text-[12.5px] leading-relaxed">
                    <div className="font-medium">{error}</div>
                    {isNetworkErrorMessage(error) && (
                      <div className="mt-0.5 text-[11.5px] text-[#E28A8A]/80">
                        Start the FastAPI backend on port 8000 (uvicorn main:app) and click Run Backtest.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeView === 'overview' && (
                <>
                  {/* Row 1: Hero Performance Chart + Strategy Config Card */}
                  <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
                    <div className="lg:col-span-7">{renderHeroCard(310)}</div>
                    <div className="lg:col-span-5">
                      <BacktestForm
                        onRun={onRun}
                        loading={loading}
                        tickers={tickerList}
                        externalConfig={syncedConfig}
                        onConfigChange={setActiveConfig}
                      />
                    </div>
                  </div>

                  {/* Row 2: 4-Card Monochrome KPI Bento Row */}
                  {displayResult && <MetricsKpiGrid metrics={displayResult.metrics} />}

                  {/* Row 3: Comparison Card + Trade History */}
                  {displayResult && (
                    <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
                      <div className="lg:col-span-5">
                        <MetricsComparisonCard metrics={displayResult.metrics} />
                      </div>
                      <div className="lg:col-span-7">
                        <TradeLedgerCard trades={displayResult.trades} maxHeight={235} />
                      </div>
                    </div>
                  )}
                </>
              )}

              {activeView === 'equity' && (
                <>
                  {renderHeroCard(420)}
                  {displayResult && <MetricsKpiGrid metrics={displayResult.metrics} />}
                </>
              )}

              {activeView === 'price' && (
                <>
                  {renderHeroCard(420)}
                  {displayResult && <MetricsComparisonCard metrics={displayResult.metrics} />}
                </>
              )}

              {activeView === 'trades' && (
                <TradeLedgerCard
                  trades={displayResult?.trades}
                  maxHeight={540}
                  allowForcedFilter
                />
              )}
            </div>
          </div>
          </div>
        </Terminal3DShowcase>
      </div>
    </section>
  )
}
