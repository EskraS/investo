import { useEffect, useMemo, useState } from 'react'
import Header from './components/Header'
import CustomCursor from './components/CustomCursor'
import BacktestWorkspace from './components/BacktestWorkspace'
import BacktestWordBridge from './components/BacktestWordBridge'
import FooterSection from './components/FooterSection'
import { runBacktest } from './api'
import { buildPreviewBacktest } from './previewData'

import HeroCandleChart from './components/HeroCandleChart'
import StockTicker from './components/StockTicker'
import AboutSection from './components/AboutSection'


export default function App() {
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  const previewResult = useMemo(() => buildPreviewBacktest(), [])

  // Silently upgrade from preview to live backend data on initial mount if API is reachable
  useEffect(() => {
    let cancelled = false
    runBacktest({
      ticker: 'aapl.us',
      fast: 20,
      slow: 50,
      commission_pct: 0.05,
      position_pct: 50,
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

  return (
    <main>
      <Header />
      <CustomCursor />
      <HeroCandleChart />
      <StockTicker />
      <AboutSection />
      <BacktestWorkspace
        result={result}
        previewResult={error ? null : previewResult}
        isPreview={!result && !error}
        error={error}
        loading={loading}
        onRun={handleRun}
      />
      <FooterSection />
      <BacktestWordBridge />
    </main>
  )
}
