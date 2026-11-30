import { useEffect, useRef, useState } from 'react'
import { ColorType, CrosshairMode, LineStyle, createChart } from 'lightweight-charts'

function formatPrice(val) {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—'
  return `$${val.toFixed(2)}`
}

function computeRollingSma(priceRows, period) {
  if (!Number.isInteger(period) || period < 2 || !Array.isArray(priceRows)) return []
  const result = []
  let sum = 0
  for (let i = 0; i < priceRows.length; i++) {
    sum += priceRows[i].close
    if (i >= period) {
      sum -= priceRows[i - period].close
    }
    if (i >= period - 1) {
      result.push({
        time: priceRows[i].date,
        value: sum / period,
      })
    }
  }
  return result
}

/**
 * Underlying price series with Fast/Slow SMA overlays and buy/sell/forced-close markers
 * styled in Meridian's monochrome Obsidian & Bone palette.
 */
export default function PriceChart({ price, trades, params, sma, height = 310 }) {
  const containerRef = useRef(null)
  const latestBar = Array.isArray(price) && price.length > 0 ? price[price.length - 1] : null
  const [hoverBar, setHoverBar] = useState(null)

  const hasValidSma =
    Number.isInteger(params?.fast) &&
    Number.isInteger(params?.slow) &&
    params.fast >= 2 &&
    params.slow > params.fast

  useEffect(() => {
    setHoverBar(null)
  }, [price])

  useEffect(() => {
    const container = containerRef.current
    if (!container || !Array.isArray(price) || price.length === 0) return

    const width = container.clientWidth || 600
    const chartHeight = container.clientHeight || height

    const chart = createChart(container, {
      width,
      height: chartHeight,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: 'rgba(237, 232, 223, 0.48)',
        fontFamily: '"Spline Sans Mono", ui-monospace, "SF Mono", monospace',
        fontSize: 10.5,
      },
      grid: {
        vertLines: { visible: false },
        horzLines: { color: 'rgba(237, 232, 223, 0.06)' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: 'rgba(237, 232, 223, 0.28)',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: '#1a1e1e',
        },
        horzLine: {
          color: 'rgba(237, 232, 223, 0.20)',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: '#1a1e1e',
        },
      },
      rightPriceScale: {
        borderColor: 'rgba(237, 232, 223, 0.08)',
      },
      timeScale: {
        borderColor: 'rgba(237, 232, 223, 0.08)',
        timeVisible: false,
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
      },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true,
      },
    })

    const priceSeries = chart.addAreaSeries({
      lineColor: '#EDE8DF',
      topColor: 'rgba(237, 232, 223, 0.12)',
      bottomColor: 'rgba(237, 232, 223, 0.0)',
      lineWidth: 1.8,
      priceFormat: { type: 'price', precision: 2, minMove: 0.01 },
      lastValueVisible: true,
      priceLineVisible: false,
    })

    priceSeries.setData(price.map((row) => ({ time: row.date, value: row.close })))

    if (hasValidSma) {
      const fastSeries = chart.addLineSeries({
        color: 'rgba(237, 232, 223, 0.78)',
        lineWidth: 1.25,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      })
      const slowSeries = chart.addLineSeries({
        color: 'rgba(237, 232, 223, 0.36)',
        lineWidth: 1.25,
        lineStyle: LineStyle.Dashed,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      })
      const fastPoints =
        Array.isArray(sma?.fast) && sma.fast.length > 0
          ? sma.fast.map((row) => ({ time: row.date, value: row.value }))
          : computeRollingSma(price, params.fast)
      const slowPoints =
        Array.isArray(sma?.slow) && sma.slow.length > 0
          ? sma.slow.map((row) => ({ time: row.date, value: row.value }))
          : computeRollingSma(price, params.slow)

      fastSeries.setData(fastPoints)
      slowSeries.setData(slowPoints)
    }

    const dateSet = new Set(price.map((p) => p.date))
    const markers = []
    if (Array.isArray(trades)) {
      for (const t of trades) {
        if (t.entry_date && dateSet.has(t.entry_date)) {
          markers.push({
            time: t.entry_date,
            position: 'belowBar',
            color: '#EDE8DF',
            shape: 'arrowUp',
            text: 'BUY',
          })
        }
        if (t.exit_date && dateSet.has(t.exit_date)) {
          if (t.forced_close) {
            markers.push({
              time: t.exit_date,
              position: 'aboveBar',
              color: '#C8B898',
              shape: 'circle',
              text: 'END',
            })
          } else {
            markers.push({
              time: t.exit_date,
              position: 'aboveBar',
              color: '#9E9990',
              shape: 'arrowDown',
              text: 'SELL',
            })
          }
        }
      }
    }
    markers.sort((a, b) => a.time.localeCompare(b.time))
    priceSeries.setMarkers(markers)

    chart.timeScale().fitContent()

    const handleCrosshairMove = (param) => {
      if (!param || !param.time || !param.seriesData) {
        setHoverBar(null)
        return
      }
      const closeData = param.seriesData.get(priceSeries)
      if (!closeData) {
        setHoverBar(null)
        return
      }
      setHoverBar({
        date: String(param.time),
        close: closeData.value ?? null,
      })
    }

    chart.subscribeCrosshairMove(handleCrosshairMove)

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      const nextW = Math.floor(entry.contentRect.width)
      const nextH = Math.floor(entry.contentRect.height)
      if (nextW > 0 && nextH > 0) {
        chart.applyOptions({ width: nextW, height: nextH })
      }
    })
    observer.observe(container)

    return () => {
      chart.unsubscribeCrosshairMove(handleCrosshairMove)
      observer.disconnect()
      chart.remove()
    }
  }, [price, trades, params?.fast, params?.slow, sma, hasValidSma, height])

  const displayBar = hoverBar ?? latestBar

  return (
    <div>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#EDE8DF]/75">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3 bg-[#EDE8DF]" aria-hidden="true" />
            <span>Close</span>
          </span>
          {hasValidSma && (
            <>
              <span className="inline-flex items-center gap-1.5 text-[#EDE8DF]/70">
                <span className="h-0.5 w-3 bg-[#EDE8DF]/75" aria-hidden="true" />
                <span>SMA {params.fast}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#EDE8DF]/50">
                <span
                  className="inline-block w-3 border-t border-dashed border-[#EDE8DF]/45"
                  aria-hidden="true"
                />
                <span>SMA {params.slow}</span>
              </span>
            </>
          )}
          <span className="inline-flex items-center gap-1 text-[#EDE8DF]">
            <span className="text-[9px]" aria-hidden="true">▲</span>
            <span>Buy</span>
          </span>
          <span className="inline-flex items-center gap-1 text-[#9E9990]">
            <span className="text-[9px]" aria-hidden="true">▼</span>
            <span>Sell</span>
          </span>
          <span className="inline-flex items-center gap-1 text-[#C8B898]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C8B898]" aria-hidden="true" />
            <span>Forced</span>
          </span>
        </div>

        {displayBar && (
          <div className="flex items-center gap-3 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10.5px] tabular-nums">
            <span className="text-[#EDE8DF]/40">{displayBar.date}</span>
            <span className="text-[#EDE8DF]">
              Close <strong className="font-medium">{formatPrice(displayBar.close)}</strong>
            </span>
          </div>
        )}
      </div>

      <div
        ref={containerRef}
        style={{ height: `${height}px` }}
        className="w-full overflow-hidden rounded-[12px] border border-[#EDE8DF]/10 bg-[#0d0f0f]/80"
        aria-label="Underlying price and trade signals chart"
      />
    </div>
  )
}
