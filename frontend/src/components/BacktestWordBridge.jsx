import { useEffect, useRef } from 'react'

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v))
}

function lerp(a, b, t) {
  return a + (b - a) * t
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

/**
 * Cross-section scroll bridge that flies the highlighted "backtest" token
 * from AboutSection's quote into BacktestWorkspace's "Try our backtest" heading,
 * then retracts the highlight rectangle on arrival.
 */
export default function BacktestWordBridge() {
  const flyerRef = useRef(null)

  useEffect(() => {
    const flyer = flyerRef.current
    if (!flyer) return

    const capitalEl = document.getElementById('capital')
    const sourceEl = document.querySelector('[data-backtest-source]')
    const targetEl = document.querySelector('[data-backtest-target]')
    const targetRectEl = document.querySelector('[data-backtest-target-rect]')
    const targetTextEl = document.querySelector('[data-backtest-target-text]')

    if (!capitalEl || !sourceEl || !targetEl || !targetRectEl || !targetTextEl) return

    const reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reducedMotion = reducedMq.matches
    let targetProg = 0
    let smoothProg = 0
    let rafId = 0
    let prevTime = performance.now()
    let landed = false
    let rectAnim = null
    let textAnim = null

    function cancelLandingAnimations() {
      if (rectAnim) {
        rectAnim.cancel()
        rectAnim = null
      }
      if (textAnim) {
        textAnim.cancel()
        textAnim = null
      }
    }

    function resetTargetChrome() {
      cancelLandingAnimations()
      targetRectEl.style.opacity = '0'
      targetRectEl.style.transform = 'scaleX(0)'
      targetTextEl.style.color = ''
    }

    function playLandingDissolve() {
      cancelLandingAnimations()
      if (typeof targetRectEl.animate === 'function') {
        rectAnim = targetRectEl.animate(
          [
            { transform: 'scaleX(1)', opacity: 1 },
            { transform: 'scaleX(0)', opacity: 0 },
          ],
          {
            duration: 420,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'forwards',
          }
        )
      } else {
        targetRectEl.style.opacity = '0'
        targetRectEl.style.transform = 'scaleX(0)'
      }

      if (typeof targetTextEl.animate === 'function') {
        textAnim = targetTextEl.animate(
          [{ color: '#0d0f0f' }, { color: '#EDE8DF' }],
          {
            duration: 380,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'forwards',
          }
        )
      } else {
        targetTextEl.style.color = '#EDE8DF'
      }
    }

    function measureFlyProgress() {
      const capitalRect = capitalEl.getBoundingClientRect()
      const dstRect = targetEl.getBoundingClientRect()
      const vh = window.innerHeight || 900

      if (capitalRect.bottom > vh) return 0
      if (dstRect.top <= vh * 0.26) return 1

      const distFromStart = vh - capitalRect.bottom
      const totalTravel = Math.max(120, dstRect.top - vh * 0.26 + distFromStart)
      return clamp(distFromStart / totalTravel, 0, 1)
    }

    function applyVisuals(prog, isInitial) {
      if (reducedMotion) {
        flyer.style.visibility = 'hidden'
        sourceEl.style.opacity = ''
        targetEl.style.opacity = '1'
        resetTargetChrome()
        landed = false
        return
      }

      if (prog <= 0.002) {
        flyer.style.visibility = 'hidden'
        sourceEl.style.opacity = ''
        targetEl.style.opacity = '0'
        if (landed) {
          landed = false
        }
        resetTargetChrome()
        return
      }

      if (prog >= 0.995) {
        flyer.style.visibility = 'hidden'
        sourceEl.style.opacity = '0'
        targetEl.style.opacity = '1'
        if (!landed) {
          landed = true
          if (isInitial) {
            resetTargetChrome()
          } else {
            playLandingDissolve()
          }
        }
        return
      }

      if (landed) {
        landed = false
        resetTargetChrome()
      }

      sourceEl.style.opacity = '0'
      targetEl.style.opacity = '0'

      const srcRect = sourceEl.getBoundingClientRect()
      const dstRect = targetEl.getBoundingClientRect()
      const eased = easeInOutCubic(prog)

      const srcCx = srcRect.left + srcRect.width / 2
      const srcCy = srcRect.top + srcRect.height / 2
      const dstCx = dstRect.left + dstRect.width / 2
      const dstCy = dstRect.top + dstRect.height / 2

      const cx = lerp(srcCx, dstCx, eased)
      const cy = lerp(srcCy, dstCy, eased)
      const scale = lerp(srcRect.height / Math.max(1, dstRect.height), 1, eased)

      flyer.style.visibility = 'visible'
      flyer.style.opacity = '1'
      flyer.style.transform = `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(4)})`
    }

    function step(now) {
      const dt = Math.min((now - prevTime) / 1000, 0.05)
      prevTime = now

      const diff = targetProg - smoothProg
      if (Math.abs(diff) > 0.0005) {
        smoothProg += diff * (1 - Math.exp(-12 * dt))
        applyVisuals(smoothProg, false)
        rafId = requestAnimationFrame(step)
      } else {
        smoothProg = targetProg
        applyVisuals(smoothProg, false)
        rafId = 0
      }
    }

    function onScrollOrResize() {
      if (reducedMotion) {
        applyVisuals(1, true)
        return
      }
      targetProg = measureFlyProgress()
      if (!rafId) {
        prevTime = performance.now()
        rafId = requestAnimationFrame(step)
      }
    }

    function onReducedChange() {
      reducedMotion = reducedMq.matches
      if (reducedMotion) {
        if (rafId) {
          cancelAnimationFrame(rafId)
          rafId = 0
        }
        applyVisuals(1, true)
      } else {
        targetProg = measureFlyProgress()
        smoothProg = targetProg
        applyVisuals(smoothProg, true)
      }
    }

    if (reducedMotion) {
      applyVisuals(1, true)
    } else {
      targetProg = measureFlyProgress()
      smoothProg = targetProg
      applyVisuals(smoothProg, true)
    }

    window.addEventListener('scroll', onScrollOrResize, { passive: true })
    window.addEventListener('resize', onScrollOrResize, { passive: true })
    reducedMq.addEventListener('change', onReducedChange)

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      cancelLandingAnimations()
      window.removeEventListener('scroll', onScrollOrResize)
      window.removeEventListener('resize', onScrollOrResize)
      reducedMq.removeEventListener('change', onReducedChange)
      sourceEl.style.opacity = ''
      targetEl.style.opacity = '1'
      resetTargetChrome()
    }
  }, [])

  return (
    <div
      ref={flyerRef}
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-50"
      style={{ visibility: 'hidden' }}
    >
      <span className="relative inline-block font-['Archivo','Helvetica_Neue',Arial,sans-serif] text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-[1.08] tracking-[-0.025em]">
        <span className="pointer-events-none absolute -inset-x-[0.18em] -inset-y-[0.06em] rounded-[5px] bg-[#EDE8DF]" />
        <span className="relative z-10 text-[#0d0f0f]">backtest</span>
      </span>
    </div>
  )
}
