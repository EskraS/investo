const INITIAL_CASH = 10000.0
const TRADING_DAYS = 252

function formatIsoDate(date) {
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function generateTradingDates(count) {
  const dates = []
  const cur = new Date(Date.UTC(2024, 0, 2))
  while (dates.length < count) {
    const day = cur.getUTCDay()
    if (day !== 0 && day !== 6) {
      dates.push(formatIsoDate(cur))
    }
    cur.setUTCDate(cur.getUTCDate() + 1)
  }
  return dates
}

function computeRollingSmaValues(closes, period) {
  const out = new Array(closes.length).fill(null)
  let sum = 0
  for (let i = 0; i < closes.length; i++) {
    sum += closes[i]
    if (i >= period) sum -= closes[i - period]
    if (i >= period - 1) out[i] = sum / period
  }
  return out
}

function totalReturnPct(equity) {
  if (!equity.length) return null
  return (equity[equity.length - 1] / equity[0] - 1) * 100
}

function cagrPct(equity) {
  if (!equity.length) return null
  const nDays = equity.length - 1
  if (nDays <= 0) return 0
  return (Math.pow(equity[equity.length - 1] / equity[0], TRADING_DAYS / nDays) - 1) * 100
}

function maxDrawdownPct(equity) {
  if (!equity.length) return null
  let peak = equity[0]
  let worst = 0
  for (const val of equity) {
    if (val > peak) peak = val
    if (peak === 0) continue
    const dd = val / peak - 1
    if (dd < worst) worst = dd
  }
  return worst * 100
}

function sharpeRatio(equity) {
  if (equity.length < 2) return null
  const returns = []
  for (let i = 1; i < equity.length; i++) {
    returns.push(equity[i] / equity[i - 1] - 1)
  }
  const n = returns.length
  const mean = returns.reduce((acc, r) => acc + r, 0) / n
  const variance = returns.reduce((acc, r) => acc + Math.pow(r - mean, 2), 0) / n
  if (variance === 0) return mean === 0 ? 0 : null
  return (mean / Math.sqrt(variance)) * Math.sqrt(TRADING_DAYS)
}

function winRatePct(trades) {
  if (!trades.length) return null
  const wins = trades.filter((t) => t.return_pct > 0).length
  return (wins / trades.length) * 100
}

/**
 * Generates a mathematically self-consistent SMA crossover preview dataset
 * matching the exact JSON contract returned by POST /api/backtest.
 */
export function buildPreviewBacktest(initialCapital = 10000) {
  const fast = 20
  const slow = 50
  const commission_pct = 0.05
  const position_pct = 5
  const startingEquity = Number(initialCapital) || INITIAL_CASH
  const rate = commission_pct / 100
  const size = position_pct / 100

  const barCount = 520
  const dates = generateTradingDates(barCount)

  // Deterministic multi-regime price curve (uptrends + clean pullbacks for ~7-9 crossovers)
  const price = []
  let prevClose = 176.4
  for (let i = 0; i < barCount; i++) {
    const waveA = Math.sin(i * 0.072) * 1.45
    const waveB = Math.sin(i * 0.195 + 0.8) * 0.85
    const regime = Math.cos(i * 0.031) * 0.42
    const drift = 0.085
    const pctMove = (drift + waveA * 0.36 + waveB * 0.25 + regime * 0.45) / 100

    const open = Number((prevClose * (1 + Math.sin(i * 1.3) * 0.0022)).toFixed(2))
    const close = Number(Math.max(40, prevClose * (1 + pctMove)).toFixed(2))
    price.push({ date: dates[i], open, close })
    prevClose = close
  }

  const closes = price.map((p) => p.close)
  const fastSma = computeRollingSmaValues(closes, fast)
  const slowSma = computeRollingSmaValues(closes, slow)
  const above = closes.map((_, i) =>
    fastSma[i] !== null && slowSma[i] !== null ? fastSma[i] > slowSma[i] : false
  )

  let cash = startingEquity
  let shares = 0
  let entry = null
  let pending = null
  const trades = []
  const strategyCurve = []

  const closePosition = (i, fillPrice, forced) => {
    cash += shares * fillPrice * (1 - rate)
    const [entryIdx, entryPrice] = entry
    trades.push({
      entry_date: price[entryIdx].date,
      entry_price: entryPrice,
      exit_date: price[i].date,
      exit_price: fillPrice,
      return_pct: ((fillPrice * (1 - rate)) / (entryPrice * (1 + rate)) - 1) * 100,
      forced_close: forced,
    })
    shares = 0
    entry = null
  }

  for (let i = 0; i < price.length; i++) {
    if (pending === 'buy') {
      const fill = price[i].open
      const notional = cash * size
      shares = notional / (fill * (1 + rate))
      cash -= shares * fill * (1 + rate)
      entry = [i, fill]
    } else if (pending === 'sell') {
      closePosition(i, price[i].open, false)
    }
    pending = null

    const wasAbove = i > 0 ? above[i - 1] : false
    if (shares === 0 && above[i] && !wasAbove) {
      pending = 'buy'
    } else if (shares > 0 && wasAbove && !above[i]) {
      pending = 'sell'
    }

    strategyCurve.push(cash + shares * price[i].close)
  }

  if (shares > 0) {
    closePosition(price.length - 1, price[price.length - 1].close, true)
    strategyCurve[strategyCurve.length - 1] = cash
  }

  const firstClose = price[0].close
  const equity_curve = price.map((bar, i) => ({
    date: bar.date,
    strategy: Number(strategyCurve[i].toFixed(2)),
    buyhold: Number(((startingEquity * bar.close) / firstClose).toFixed(2)),
  }))

  const stratEq = equity_curve.map((row) => row.strategy)
  const bhEq = equity_curve.map((row) => row.buyhold)

  const sma = {
    fast: fastSma
      .map((val, idx) => (val !== null ? { date: price[idx].date, value: val } : null))
      .filter(Boolean),
    slow: slowSma
      .map((val, idx) => (val !== null ? { date: price[idx].date, value: val } : null))
      .filter(Boolean),
  }

  return {
    ticker: 'aapl.us',
    params: {
      fast,
      slow,
      commission_pct,
      position_pct,
      initial_capital: startingEquity,
      start_date: null,
      end_date: null,
    },
    equity_curve,
    trades,
    price,
    sma,
    metrics: {
      strategy: {
        total_return_pct: totalReturnPct(stratEq),
        cagr_pct: cagrPct(stratEq),
        max_drawdown_pct: maxDrawdownPct(stratEq),
        sharpe: sharpeRatio(stratEq),
        win_rate_pct: winRatePct(trades),
        num_trades: trades.length,
      },
      buyhold: {
        total_return_pct: totalReturnPct(bhEq),
        cagr_pct: cagrPct(bhEq),
        max_drawdown_pct: maxDrawdownPct(bhEq),
        sharpe: sharpeRatio(bhEq),
        win_rate_pct: null,
        num_trades: 1,
      },
    },
  }
}
