import { useEffect, useMemo, useState } from 'react'
import Header from './components/Header'
import CustomCursor from './components/CustomCursor'
import BacktestWorkspace from './components/BacktestWorkspace'
import BacktestWordBridge from './components/BacktestWordBridge'
import FooterSection from './components/FooterSection'
import { TICKER_OPTIONS } from './components/BacktestForm'
import { fetchTickers, runBacktest } from './api'
import { buildPreviewBacktest } from './previewData'

import HeroCandleChart from './components/HeroCandleChart'
import StockTicker from './components/StockTicker'
import AboutSection from './components/AboutSection'


export default function App() {
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [tickers, setTickers] = useState(TICKER_OPTIONS)
  const [externalRunRequest, setExternalRunRequest] = useState(null)

  const previewResult = useMemo(() => buildPreviewBacktest(), [])

  // Silently fetch backend ticker catalog and upgrade from preview to live backtest on mount
  useEffect(() => {
    let cancelled = false
    fetchTickers()
      .then((res) => {
        if (!cancelled && Array.isArray(res?.tickers) && res.tickers.length > 0) {
          setTickers(res.tickers)
        }
      })
      .catch(() => {
        // Keep local TICKER_OPTIONS fallback if offline
      })

    runBacktest({
      ticker: 'aapl.us',
      fast: 20,
      slow: 50,
      commission_pct: 0.05,
      position_pct: 5,
      initial_capital: 10000,
    })
      .then((data) => {
        if (!cancelled) setResult(data)
      })
      .catch(() => {
        // Keep calm Preview Mode on initial load if backend is offline
      })

    return () => {
      cancelled = true
    }
  }, [])

  async function handleRun(params) {
    setLoading(true)
    setError(null)
    try {
      setResult(await runBacktest(params))
    } catch (e) {
      setError(e.message)
      setResult(null) // a failed run must not leave yesterday's chart on screen
    } finally {
      setLoading(false)
    }
  }

  function jumpToBacktesterWith(partialConfig) {
    setExternalRunRequest({ ...partialConfig, _ts: Date.now() })
    const el = document.getElementById('method')
    if (el) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })
    }
  }

  return (
    <main>
      <Header />
      <CustomCursor />
      <HeroCandleChart />
      <StockTicker onBacktestTicker={(ticker) => jumpToBacktesterWith({ ticker })} />
      <AboutSection onApplyPositionPct={(position_pct) => jumpToBacktesterWith({ position_pct })} />
      <BacktestWorkspace
        result={result}
        previewResult={error ? null : previewResult}
        isPreview={!result && !error}
        error={error}
        loading={loading}
        tickers={tickers}
        externalRunRequest={externalRunRequest}
        onRun={handleRun}
      />
      <FooterSection />
      <BacktestWordBridge />
    </main>
  )
}
