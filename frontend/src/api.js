// Single API client. The base URL is baked in at build time:
// import.meta.env.VITE_API_URL is replaced when Vite builds.
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

async function parseError(res) {
  const body = await res.json().catch(() => ({}))
  return body.detail ?? `Request failed: ${res.status}`
}

export async function runBacktest({
  ticker,
  fast,
  slow,
  commission_pct,
  position_pct,
  initial_capital = 10000,
  start_date = null,
  end_date = null,
}) {
  const res = await fetch(`${API_URL}/api/backtest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ticker,
      fast,
      slow,
      commission_pct,
      position_pct,
      initial_capital,
      start_date: start_date || null,
      end_date: end_date || null,
    }),
  })
  if (!res.ok) {
    throw new Error(await parseError(res))
  }
  return res.json()
}

export async function fetchTickers() {
  const res = await fetch(`${API_URL}/api/tickers`)
  if (!res.ok) {
    throw new Error(await parseError(res))
  }
  return res.json()
}

export async function fetchQuotes() {
  const res = await fetch(`${API_URL}/api/quotes`)
  if (!res.ok) {
    throw new Error(await parseError(res))
  }
  return res.json()
}

export async function submitContact({ email, message }) {
  const res = await fetch(`${API_URL}/api/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, message }),
  })
  if (!res.ok) {
    throw new Error(await parseError(res))
  }
  return res.json()
}
