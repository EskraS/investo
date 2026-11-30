import { useEffect, useRef, useState } from 'react'
import { ColorType, CrosshairMode, LineStyle, createChart } from 'lightweight-charts'

const USD_FMT = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

function formatUsd(val) {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—'
  return USD_FMT.format(val)
}

/**
 * Equity curve comparison (Strategy vs. Buy & Hold) styled in Meridian Obsidian & Bone.
 */
export default function EquityChart({ data, height = 310 }) {
  const containerRef = useRef(null)
  const latestPoint = Array.isArray(data) && data.length > 0 ? data[data.length - 1] : null
  const [hoverPoint, setHoverPoint] = useState(null)

  useEffect(() => {
    setHoverPoint(null)
  }, [data])

  useEffect(() => {
    const container = containerRef.current
    if (!container || !Array.isArray(data) || data.length === 0) return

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
          color: 'rgba(237, 232, 223, 0.30)',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: '#1a1e1e',
        },
        horzLine: {
          color: 'rgba(237, 232, 223, 0.22)',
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

    const strategySeries = chart.addAreaSeries({
      lineColor: '#EDE8DF',
      topColor: 'rgba(237, 232, 223, 0.20)',
      bottomColor: 'rgba(237, 232, 223, 0.0)',
      lineWidth: 2.2,
      priceFormat: { type: 'price', precision: 0, minMove: 1 },
      lastValueVisible: true,
      priceLineVisible: false,
    })

    const buyholdSeries = chart.addLineSeries({
      color: 'rgba(237, 232, 223, 0.36)',
      lineWidth: 1.5,
      lineStyle: LineStyle.Dashed,
      priceFormat: { type: 'price', precision: 0, minMove: 1 },
      lastValueVisible: true,
      priceLineVisible: false,
    })

    strategySeries.setData(data.map((row) => ({ time: row.date, value: row.strategy })))
    buyholdSeries.setData(data.map((row) => ({ time: row.date, value: row.buyhold })))

    chart.timeScale().fitContent()

    const handleCrosshairMove = (param) => {
      if (!param || !param.time || !param.seriesData) {
        setHoverPoint(null)
        return
      }
      const stratVal = param.seriesData.get(strategySeries)
      const bhVal = param.seriesData.get(buyholdSeries)
      if (!stratVal && !bhVal) {
        setHoverPoint(null)
        return
      }
      setHoverPoint({
        date: String(param.time),
        strategy: stratVal?.value ?? null,
        buyhold: bhVal?.value ?? null,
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
  }, [data, height])

  const displayPoint = hoverPoint ?? latestPoint

  return (
    <div>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-3.5 text-[#EDE8DF]/80">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#EDE8DF]" aria-hidden="true" />
            <span>Strategy</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#EDE8DF]/50">
            <span
              className="inline-block w-3 border-t border-dashed border-[#EDE8DF]/50"
              aria-hidden="true"
            />
            <span>Buy &amp; Hold</span>
          </span>
        </div>

        {displayPoint && (
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10.5px] tabular-nums">
            <span className="text-[#EDE8DF]/40">{displayPoint.date}</span>
            <span className="text-[#EDE8DF]">
              Strat <strong className="font-medium">{formatUsd(displayPoint.strategy)}</strong>
            </span>
            <span className="text-[#EDE8DF]/55">
              B&amp;H <strong className="font-medium">{formatUsd(displayPoint.buyhold)}</strong>
            </span>
          </div>
        )}
      </div>

      <div
        ref={containerRef}
        style={{ height: `${height}px` }}
        className="w-full overflow-hidden rounded-[12px] border border-[#EDE8DF]/10 bg-[#0d0f0f]/80"
        aria-label="Equity curve chart"
      />
    </div>
  )
}
