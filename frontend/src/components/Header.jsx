import { useEffect, useRef, useState } from 'react'
import meridianLogo from '../../svgs/meridian.svg'

const LONDON_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London',
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

const NAV_LINK_CLASS =
  "relative py-[0.35rem] text-[#EDE8DF]/55 no-underline transition-colors duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:text-[#EDE8DF] after:content-[''] after:absolute after:left-0 after:bottom-[0.05rem] after:w-full after:h-px after:bg-[#EDE8DF] after:scale-x-0 after:origin-right after:transition-transform after:duration-[420ms] after:ease-[cubic-bezier(0.22,1,0.36,1)] hover:after:scale-x-100 hover:after:origin-left"

function formatClock() {
  const parts = Object.fromEntries(
    LONDON_FORMATTER.formatToParts(new Date()).map(({ type, value }) => [type, value])
  )
  return `London ${parts.weekday} ${parts.day} ${parts.month} · ${parts.hour}:${parts.minute}`
}

export default function Header() {
  const [scrolled, setScrolled] = useState(false)
  const [progress, setProgress] = useState(0)
  const [clock, setClock] = useState(formatClock)
  const ctaRef = useRef(null)

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      const max = document.documentElement.scrollHeight - window.innerHeight
      setProgress(max > 0 ? Math.min(Math.max(y / max, 0), 1) : 0)
      setScrolled(y > 40)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const id = setInterval(() => setClock(formatClock()), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    const el = ctaRef.current
    if (!el) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    if (!fine || reduced) return

    let rect = el.getBoundingClientRect()
    const onEnter = () => { rect = el.getBoundingClientRect() }
    const onMove = (e) => {
      const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.28
      const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.28
      el.style.transform = `translate3d(${dx}px,${dy}px,0)`
    }
    const onLeave = () => { el.style.transform = '' }

    el.addEventListener('pointerenter', onEnter)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    return () => {
      el.removeEventListener('pointerenter', onEnter)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  function scrollToTop(e) {
    e.preventDefault()
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
  }

  function scrollToAbout(e) {
    e.preventDefault()
    const section = document.getElementById('capital')
    if (!section) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const scrollable = Math.max(0, section.offsetHeight - window.innerHeight)
    const targetY = window.scrollY + section.getBoundingClientRect().top + scrollable * 0.64
    window.scrollTo({ top: targetY, behavior: reduced ? 'auto' : 'smooth' })
  }

  function scrollToSection(e, id) {
    e.preventDefault()
    const el = document.getElementById(id)
    if (!el) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })
  }

  return (
    <header
      id="nav"
      className={`fixed top-0 left-0 right-0 z-[900] flex items-center justify-between gap-8 px-[clamp(20px,4vw,56px)] backdrop-blur-[18px] backdrop-saturate-[140%] border-b transition-[background-color,border-color,padding] duration-[400ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:backdrop-blur-none ${
        scrolled
          ? 'bg-[#0d0f0f]/[0.86] border-[#EDE8DF]/[0.14] py-[0.85rem]'
          : 'bg-[#0d0f0f]/[0.62] border-transparent py-[1.15rem]'
      }`}
    >
      <a
        className="flex items-center gap-[0.6rem] font-extrabold text-[0.95rem] tracking-[0.28em] text-[#EDE8DF] no-underline"
        href="#top"
        onClick={scrollToTop}
        data-cursor="hover"
      >
        <img
          src={meridianLogo}
          alt=""
          aria-hidden="true"
          className="h-[22px] w-auto"
        />
        <b className="font-extrabold">Meridian</b>
      </a>

      <nav className="hidden min-[861px]:flex gap-[clamp(3rem,12vw,14rem)] text-[0.82rem] tracking-[0.04em]" aria-label="Primary">
        <a className={NAV_LINK_CLASS} href="#top" onClick={scrollToTop} data-cursor="hover">Home</a>
        <a className={NAV_LINK_CLASS} href="#capital" onClick={scrollToAbout} data-cursor="hover">About</a>
        <a className={NAV_LINK_CLASS} href="#method" onClick={(e) => scrollToSection(e, 'method')} data-cursor="hover">Backtest</a>
      </nav>

      <div className="flex items-center gap-[1.2rem]">
        <span className="hidden min-[861px]:inline font-['Spline_Sans_Mono',ui-monospace,'SF_Mono',monospace] text-[10.5px] tracking-[0.12em] uppercase text-[#EDE8DF]/55 whitespace-nowrap">
          {clock}
        </span>
        <a
          className="inline-flex items-center gap-2 px-[1.15rem] py-[0.6rem] rounded-full text-[0.8rem] tracking-[0.04em] border border-[#EDE8DF] bg-transparent text-[#EDE8DF] no-underline will-change-transform transition-[background-color,color,border-color,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#EDE8DF] hover:text-[#0d0f0f] active:scale-[0.96]"
          href="#contact"
          onClick={(e) => scrollToSection(e, 'contact')}
          data-cursor="hover"
          ref={ctaRef}
        >
          Talk to us
        </a>
      </div>

      <div
        className="absolute left-[clamp(20px,4vw,56px)] right-[clamp(20px,4vw,56px)] -bottom-px h-px bg-[#EDE8DF] origin-left"
        style={{ transform: `scaleX(${progress})` }}
        aria-hidden="true"
      />
    </header>
  )
}
