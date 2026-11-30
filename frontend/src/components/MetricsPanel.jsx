function isValidNumber(val) {
  return val !== null && val !== undefined && typeof val === 'number' && Number.isFinite(val)
}

function formatSignedPct(val) {
  if (!isValidNumber(val)) return '—'
  const sign = val > 0 ? '+' : ''
  return `${sign}${val.toFixed(2)}%`
}

function formatDrawdownPct(val) {
  if (!isValidNumber(val)) return '—'
  return `${val.toFixed(2)}%`
}

function formatRatio(val) {
  if (!isValidNumber(val)) return '—'
  return val.toFixed(2)
}

function formatWinRate(val) {
  if (!isValidNumber(val)) return '—'
  return `${val.toFixed(1)}%`
}

function formatTrades(val) {
  if (!isValidNumber(val)) return '—'
  return String(Math.round(val))
}

function formatSpread(key, stratVal, bhVal) {
  if (!isValidNumber(stratVal) || !isValidNumber(bhVal)) return { text: '—', tone: 'neutral' }
  const diff = stratVal - bhVal
  if (key === 'sharpe') {
    const sign = diff > 0 ? '+' : ''
    return {
      text: `${sign}${diff.toFixed(2)}`,
      tone: diff > 0 ? 'pos' : diff < 0 ? 'neg' : 'neutral',
    }
  }
  if (key === 'num_trades') {
    const sign = diff > 0 ? '+' : ''
    return { text: `${sign}${Math.round(diff)}`, tone: 'neutral' }
  }
  const sign = diff > 0 ? '+' : ''
  return {
    text: `${sign}${diff.toFixed(2)} pts`,
    tone: diff > 0 ? 'pos' : diff < 0 ? 'neg' : 'neutral',
  }
}

const METRIC_ROWS = [
  { key: 'total_return_pct', label: 'Total Return', format: formatSignedPct },
  { key: 'cagr_pct', label: 'CAGR', format: formatSignedPct },
  { key: 'max_drawdown_pct', label: 'Max Drawdown', format: formatDrawdownPct },
  { key: 'sharpe', label: 'Sharpe Ratio', format: formatRatio },
  { key: 'win_rate_pct', label: 'Win Rate', format: formatWinRate },
  { key: 'num_trades', label: 'Trades', format: formatTrades },
]

function KpiIcon({ kind }) {
  if (kind === 'return') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M2.5 11.25L6.25 7.5L8.75 9.75L13.5 4.75"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M10.5 4.75H13.5V7.75"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  }
  if (kind === 'cagr') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M3 13V9.5M6.33 13V6.5M9.67 13V8M13 13V3.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    )
  }
  if (kind === 'drawdown') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M8 2.5L13 4.5V8C13 10.95 10.87 13.45 8 14.25C5.13 13.45 3 10.95 3 8V4.5L8 2.5Z"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path d="M8 6V8.75" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="8" cy="10.75" r="0.7" fill="currentColor" />
      </svg>
    )
  }
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M8 5V8L10.25 9.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/**
 * 4-card monochrome bento KPI strip styled in Meridian's Obsidian & Creamy White palette.
 */
export function MetricsKpiGrid({ metrics }) {
  if (!metrics || !metrics.strategy || !metrics.buyhold) return null
  const { strategy, buyhold } = metrics

  const cards = [
    {
      kind: 'return',
      label: 'Total Return',
      sub: 'Cumulative',
      value: formatSignedPct(strategy.total_return_pct),
      pill: `B&H ${formatSignedPct(buyhold.total_return_pct)}`,
      outperforms:
        isValidNumber(strategy.total_return_pct) &&
        isValidNumber(buyhold.total_return_pct) &&
        strategy.total_return_pct >= buyhold.total_return_pct,
      valTone:
        isValidNumber(strategy.total_return_pct) && strategy.total_return_pct < 0
          ? 'text-[#EDE8DF]/65'
          : 'text-[#EDE8DF]',
    },
    {
      kind: 'cagr',
      label: 'Annualized CAGR',
      sub: '252d / yr',
      value: formatSignedPct(strategy.cagr_pct),
      pill: `B&H ${formatSignedPct(buyhold.cagr_pct)}`,
      outperforms:
        isValidNumber(strategy.cagr_pct) &&
        isValidNumber(buyhold.cagr_pct) &&
        strategy.cagr_pct >= buyhold.cagr_pct,
      valTone:
        isValidNumber(strategy.cagr_pct) && strategy.cagr_pct < 0
          ? 'text-[#EDE8DF]/65'
          : 'text-[#EDE8DF]',
    },
    {
      kind: 'drawdown',
      label: 'Max Drawdown',
      sub: 'Peak to trough',
      value: formatDrawdownPct(strategy.max_drawdown_pct),
      pill: `B&H ${formatDrawdownPct(buyhold.max_drawdown_pct)}`,
      outperforms:
        isValidNumber(strategy.max_drawdown_pct) &&
        isValidNumber(buyhold.max_drawdown_pct) &&
        strategy.max_drawdown_pct >= buyhold.max_drawdown_pct,
      valTone: 'text-[#EDE8DF]',
    },
    {
      kind: 'sharpe',
      label: 'Sharpe Ratio',
      sub: 'Risk-adjusted',
      value: formatRatio(strategy.sharpe),
      pill: `Win ${formatWinRate(strategy.win_rate_pct)}`,
      outperforms: isValidNumber(strategy.sharpe) && strategy.sharpe >= 1,
      valTone: 'text-[#EDE8DF]',
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="meridian-card relative overflow-hidden rounded-[20px] border border-[#EDE8DF]/12 border-t-[#EDE8DF]/20 bg-[#141818]/95 p-4 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.68)] transition-[border-color] duration-200 hover:border-[#EDE8DF]/24"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(150px circle at 0% 0%, rgba(237, 232, 223, 0.07), transparent 70%)',
            }}
          />
          <div className="relative z-10 flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] border border-[#EDE8DF]/16 bg-[#EDE8DF]/[0.06] text-[#EDE8DF]">
              <KpiIcon kind={card.kind} />
            </div>
            <div className="min-w-0">
              <div className="truncate text-[12.5px] font-medium text-[#EDE8DF]">{card.label}</div>
              <div className="truncate text-[11px] text-[#EDE8DF]/45">{card.sub}</div>
            </div>
          </div>

          <div className="relative z-10 mt-4 flex items-baseline justify-between gap-2">
            <span
              className={`font-['Archivo','Helvetica_Neue',Arial,sans-serif] text-[1.5rem] font-semibold leading-none tracking-[-0.025em] tabular-nums ${card.valTone}`}
            >
              {card.value}
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10px] tabular-nums ${
                card.outperforms
                  ? 'border-[#EDE8DF]/30 bg-[#EDE8DF]/14 text-[#EDE8DF]'
                  : 'border-[#EDE8DF]/15 bg-transparent text-[#EDE8DF]/55'
              }`}
            >
              {card.pill}
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}

/**
 * Monochrome comparison card matching Meridian's Obsidian & Bone visual language.
 */
export function MetricsComparisonCard({ metrics }) {
  if (!metrics || !metrics.strategy || !metrics.buyhold) return null
  const { strategy, buyhold } = metrics

  return (
    <div className="meridian-card flex h-full flex-col rounded-[20px] border border-[#EDE8DF]/12 border-t-[#EDE8DF]/20 bg-[#141818]/95 p-5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.68)]">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-['Archivo','Helvetica_Neue',Arial,sans-serif] text-[15px] font-semibold tracking-[-0.015em] text-[#EDE8DF]">
          Strategy vs. Buy &amp; Hold
        </h3>
        <span className="rounded-full border border-[#EDE8DF]/12 bg-[#0d0f0f] px-2.5 py-1 text-[11px] text-[#EDE8DF]/55">
          6 Metrics
        </span>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-left text-[12px]">
          <thead>
            <tr className="border-b border-[#EDE8DF]/10 text-[11px] font-medium text-[#EDE8DF]/45">
              <th scope="col" className="py-2 pr-3 font-medium">
                Metric
              </th>
              <th scope="col" className="px-2 py-2 text-right font-medium">
                Strategy
              </th>
              <th scope="col" className="px-2 py-2 text-right font-medium">
                Buy &amp; Hold
              </th>
              <th scope="col" className="py-2 pl-2 text-right font-medium">
                Spread
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDE8DF]/8 tabular-nums">
            {METRIC_ROWS.map((row) => {
              const stratVal = strategy[row.key]
              const bhVal = buyhold[row.key]
              const spread = formatSpread(row.key, stratVal, bhVal)
              const spreadPill =
                spread.tone === 'pos'
                  ? 'border border-[#EDE8DF]/25 bg-[#EDE8DF]/14 text-[#EDE8DF]'
                  : spread.tone === 'neg'
                    ? 'border border-[#EDE8DF]/12 bg-transparent text-[#EDE8DF]/55'
                    : 'border border-[#EDE8DF]/10 bg-transparent text-[#EDE8DF]/45'

              return (
                <tr key={row.key} className="transition-colors duration-150 hover:bg-[#EDE8DF]/[0.03]">
                  <th scope="row" className="py-2.5 pr-3 font-normal text-[#EDE8DF]/75">
                    {row.label}
                  </th>
                  <td className="px-2 py-2.5 text-right font-['Spline_Sans_Mono',ui-monospace,monospace] text-[12px] font-medium text-[#EDE8DF]">
                    {row.format(stratVal)}
                  </td>
                  <td className="px-2 py-2.5 text-right font-['Spline_Sans_Mono',ui-monospace,monospace] text-[12px] text-[#EDE8DF]/50">
                    {row.format(bhVal)}
                  </td>
                  <td className="py-2.5 pl-2 text-right">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10.5px] ${spreadPill}`}
                    >
                      {spread.text}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function MetricsPanel({ metrics }) {
  if (!metrics || !metrics.strategy || !metrics.buyhold) return null
  return (
    <div className="flex flex-col gap-5">
      <MetricsKpiGrid metrics={metrics} />
      <MetricsComparisonCard metrics={metrics} />
    </div>
  )
}
