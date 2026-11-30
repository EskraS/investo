import { useEffect, useRef } from 'react'

export default function CustomCursor() {
  const elRef = useRef(null)
  const dotRef = useRef(null)
  const ringRef = useRef(null)

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    if (!fine || reduced) return

    const el = elRef.current
    const dot = dotRef.current
    const ring = ringRef.current
    if (!el || !dot || !ring) return

    let mx = window.innerWidth / 2
    let my = window.innerHeight / 2
    let rx = mx
    let ry = my
    let prev = performance.now()
    let rafId = 0

    const SPEED = 14

    const onMove = (e) => { mx = e.clientX; my = e.clientY }
    const onOver = (e) => {
      const target = e.target.closest('[data-cursor]')
      const surface = e.target.closest('[data-cursor-surface]')
      el.dataset.state = target ? target.dataset.cursor : ''
      el.dataset.surface = surface ? surface.dataset.cursorSurface : ''
    }
    const onDown = () => el.classList.add('is-down')
    const onUp = () => el.classList.remove('is-down')

    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerover', onOver)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)

    const tick = (now) => {
      const dt = Math.min((now - prev) / 1000, 0.05)
      prev = now

      const alpha = 1 - Math.exp(-SPEED * dt)
      rx += (mx - rx) * alpha
      ry += (my - ry) * alpha

      dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerover', onOver)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
    }
  }, [])

  return (
    <div className="cursor" ref={elRef} aria-hidden="true">
      <span className="cursor__dot" ref={dotRef} />
      <span className="cursor__ring" ref={ringRef} />
    </div>
  )
}