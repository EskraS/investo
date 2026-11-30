import { useEffect, useRef, useState } from 'react'

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v))
}

function lerp(a, b, t) {
  return a + (b - a) * t
}

/**
 * Scroll-driven 3D-to-2D hardware display showcase.
 * Renders the terminal tilted in 3D space on entry, smoothly scrubs flat on scroll,
 * and clears CSS transforms (`transform: none`) once locked flat for crisp 2D rendering.
 */
export default function Terminal3DShowcase({ children, address = 'meridian.app/backtest' }) {
  const runwayRef = useRef(null)
  const stageRef = useRef(null)
  const deviceRef = useRef(null)
  const sheenRef = useRef(null)
  const interactiveRef = useRef(false)

  const [isInteractive, setIsInteractive] = useState(false)

  useEffect(() => {
    const runway = runwayRef.current
    const stage = stageRef.current
    const device = deviceRef.current
    const sheen = sheenRef.current
    if (!runway || !stage || !device || !sheen) return

    const reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const mobileMq = window.matchMedia('(max-width: 767px)')

    let reducedMotion = reducedMq.matches
    let isMobile = mobileMq.matches
    let targetProg = 0
    let smoothProg = 0
    let rafId = 0
    let prevTime = performance.now()

    function syncInteractive(nextVal) {
      if (interactiveRef.current !== nextVal) {
        interactiveRef.current = nextVal
        setIsInteractive(nextVal)
      }
    }

    function measureProgress() {
      const rect = runway.getBoundingClientRect()
      const vh = window.innerHeight || 900
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh)
      // Never trap user in 3D when already at bottom of page (e.g. after switching to a shorter tab)
      if (maxScroll > 0 && window.scrollY >= maxScroll - 4 && rect.top < vh * 0.85) {
        return 1
      }
      // Hold full 3D tilt on lower-third entry, finish flattening as heading reaches top under navbar
      const startY = isMobile ? vh * 0.72 : vh * 0.64
      const endY = isMobile ? vh * 0.28 : vh * 0.24
      return clamp((startY - rect.top) / Math.max(1, startY - endY), 0, 1)
    }

    function applyVisuals(prog) {
      if (reducedMotion) {
        stage.style.perspective = ''
        stage.style.perspectiveOrigin = ''
        device.style.transform = 'none'
        device.style.willChange = 'auto'
        device.style.transformStyle = ''
        device.style.opacity = '1'
        device.style.boxShadow =
          '0 28px 70px -20px rgba(0, 0, 0, 0.82), 0 0 32px rgba(237, 232, 223, 0.03)'
        sheen.style.opacity = '0'
        sheen.style.visibility = 'hidden'
        sheen.style.transform = 'translate3d(14%, 0, 0)'
        syncInteractive(true)
        return
      }

      const linearT = clamp(prog, 0, 1)
      const animT =
        linearT < 0.5
          ? 2 * linearT * linearT
          : 1 - Math.pow(-2 * linearT + 2, 2) / 2

      syncInteractive(animT >= 0.95)

      if (animT >= 0.995) {
        // Zero-transform lock-in for 100% subpixel-sharp typography and crisp pointer hitboxes
        stage.style.perspective = ''
        stage.style.perspectiveOrigin = ''
        device.style.transform = 'none'
        device.style.willChange = 'auto'
        device.style.transformStyle = ''
        device.style.opacity = '1'
        device.style.boxShadow =
          '0 28px 70px -20px rgba(0, 0, 0, 0.82), 0 0 32px rgba(237, 232, 223, 0.03)'
        sheen.style.opacity = '0'
        sheen.style.visibility = 'hidden'
        sheen.style.transform = 'translate3d(14%, 0, 0)'
        return
      }

      const startRx = isMobile ? 10 : 24
      const startRy = isMobile ? 0 : -14
      const startRz = isMobile ? 0 : 5
      const startY = isMobile ? 28 : 60
      const startScale = isMobile ? 0.95 : 0.86
      const startOpacity = isMobile ? 0.85 : 0.75

      const rx = lerp(startRx, 0, animT)
      const ry = lerp(startRy, 0, animT)
      const rz = lerp(startRz, 0, animT)
      const y = lerp(startY, 0, animT)
      const s = lerp(startScale, 1, animT)
      const op = lerp(startOpacity, 1, animT)

      const shadowY = lerp(48, 28, animT)
      const shadowBlur = lerp(110, 70, animT)
      const shadowAlpha = lerp(0.9, 0.82, animT)
      const haloBlur = lerp(60, 32, animT)
      const haloAlpha = lerp(0.065, 0.03, animT)

      stage.style.perspective = '1400px'
      stage.style.perspectiveOrigin = '50% 50%'
      device.style.willChange = 'transform, opacity'
      device.style.transformStyle = 'preserve-3d'
      device.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) rotateZ(${rz.toFixed(3)}deg) scale(${s.toFixed(4)})`
      device.style.opacity = op.toFixed(3)
      device.style.boxShadow = `0 ${shadowY.toFixed(1)}px ${shadowBlur.toFixed(1)}px -20px rgba(0, 0, 0, ${shadowAlpha.toFixed(3)}), 0 0 ${haloBlur.toFixed(1)}px rgba(237, 232, 223, ${haloAlpha.toFixed(3)})`

      sheen.style.visibility = 'visible'
      sheen.style.opacity = (1 - animT).toFixed(3)
      sheen.style.transform = `translate3d(${lerp(-8, 14, animT).toFixed(2)}%, 0, 0)`
    }

    function step(now) {
      const dt = Math.min((now - prevTime) / 1000, 0.05)
      prevTime = now

      const diff = targetProg - smoothProg
      if (Math.abs(diff) > 0.0003) {
        smoothProg += diff * (1 - Math.exp(-9.0 * dt))
        applyVisuals(smoothProg)
        rafId = requestAnimationFrame(step)
      } else {
        smoothProg = targetProg
        applyVisuals(smoothProg)
        rafId = 0
      }
    }

    function scheduleTick() {
      if (reducedMotion) {
        applyVisuals(1)
        return
      }
      if (!rafId) {
        prevTime = performance.now()
        rafId = requestAnimationFrame(step)
      }
    }

    function onScrollOrResize() {
      isMobile = mobileMq.matches
      if (reducedMotion) {
        applyVisuals(1)
        return
      }
      targetProg = measureProgress()
      scheduleTick()
    }

    function onReducedMotionChange() {
      reducedMotion = reducedMq.matches
      if (reducedMotion) {
        if (rafId) {
          cancelAnimationFrame(rafId)
          rafId = 0
        }
        applyVisuals(1)
      } else {
        targetProg = measureProgress()
        smoothProg = targetProg
        applyVisuals(smoothProg)
      }
    }

    // Initial synchronous hydration without jump
    if (reducedMotion) {
      applyVisuals(1)
    } else {
      targetProg = measureProgress()
      smoothProg = targetProg
      applyVisuals(smoothProg)
    }

    window.addEventListener('scroll', onScrollOrResize, { passive: true })
    window.addEventListener('resize', onScrollOrResize, { passive: true })
    reducedMq.addEventListener('change', onReducedMotionChange)
    mobileMq.addEventListener('change', onScrollOrResize)

    const resizeObserver = new ResizeObserver(onScrollOrResize)
    resizeObserver.observe(runway)

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
      window.removeEventListener('scroll', onScrollOrResize)
      window.removeEventListener('resize', onScrollOrResize)
      reducedMq.removeEventListener('change', onReducedMotionChange)
      mobileMq.removeEventListener('change', onScrollOrResize)
    }
  }, [])

  return (
    <div ref={runwayRef} className="relative mt-7">
      <div ref={stageRef}>
        <div
          ref={deviceRef}
          className="terminal-3d-device relative rounded-[24px] border border-[#EDE8DF]/[0.14] border-t-[#EDE8DF]/[0.24] bg-gradient-to-b from-[#171b1b] via-[#121515] to-[#0d0f0f] p-[10px] sm:p-[12px]"
        >
          {/* Minimal Obsidian OS/Browser Chrome Bar */}
          <div className="mb-2 flex h-8 items-center justify-between px-2.5 sm:px-3">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-[#EDE8DF]/20" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#EDE8DF]/15" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#EDE8DF]/12" />
            </div>

            <div className="flex items-center gap-1.5 rounded-full border border-[#EDE8DF]/10 bg-[#080a0a] px-3.5 py-0.5 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10.5px] text-[#EDE8DF]/50">
              <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <rect
                  x="2.25"
                  y="5.25"
                  width="7.5"
                  height="5.25"
                  rx="1.25"
                  stroke="currentColor"
                  strokeWidth="1.2"
                />
                <path
                  d="M4 5.25V3.75a2 2 0 1 1 4 0v1.5"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </svg>
              <span>{address}</span>
            </div>

            <div className="hidden items-center gap-1.5 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[9.5px] tracking-[0.14em] uppercase sm:flex">
              <span
                className={`h-1.5 w-1.5 rounded-full ${isInteractive ? 'bg-[#EDE8DF]' : 'bg-[#EDE8DF]/35'
                  }`}
                aria-hidden="true"
              />
              <span className={isInteractive ? 'text-[#EDE8DF]/80' : 'text-[#EDE8DF]/40'}>
                {isInteractive ? 'Interactive' : '3D View'}
              </span>
            </div>
          </div>

          {/* Inner Screen Viewport */}
          <div className="relative overflow-hidden rounded-[16px] border border-[#EDE8DF]/12 bg-[#0b0d0d]">
            <div
              onFocusCapture={() => {
                if (!interactiveRef.current) {
                  interactiveRef.current = true
                  setIsInteractive(true)
                }
              }}
              className={isInteractive ? 'pointer-events-auto' : 'pointer-events-none select-none'}
            >
              {children}
            </div>

            {/* Dynamic Glass Reflection Sheen */}
            <div
              ref={sheenRef}
              aria-hidden="true"
              className="terminal-3d-sheen pointer-events-none absolute inset-0 z-30"
              style={{
                background:
                  'linear-gradient(115deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.03) 35%, transparent 60%)',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
