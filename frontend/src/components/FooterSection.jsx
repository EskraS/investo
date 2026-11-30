import { useState } from 'react'
import { submitContact } from '../api'
import meridianLogo from '../../svgs/meridian.svg'

function smoothScrollTo(y) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' })
}

export default function FooterSection() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [savedId, setSavedId] = useState(null)
  const [formError, setFormError] = useState(null)

  function handleNavClick(e, id) {
    e.preventDefault()
    if (id === 'top') {
      smoothScrollTo(0)
      return
    }
    const el = document.getElementById(id)
    if (!el) return
    if (id === 'capital') {
      const scrollable = Math.max(0, el.offsetHeight - window.innerHeight)
      smoothScrollTo(window.scrollY + el.getBoundingClientRect().top + scrollable * 0.64)
      return
    }
    el.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (submitting) return
    const trimmedEmail = email.trim()
    const trimmedMsg = message.trim()
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setFormError('Enter a valid email address.')
      return
    }
    if (!trimmedMsg) {
      setFormError('Write a brief note before sending.')
      return
    }
    setSubmitting(true)
    setFormError(null)
    try {
      const res = await submitContact({ email: trimmedEmail, message: trimmedMsg })
      setSavedId(res.id ?? true)
      setEmail('')
      setMessage('')
    } catch (err) {
      setFormError(err.message || 'Could not send note.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <footer
      id="contact"
      aria-label="Contact and credits"
      className="relative w-full border-t border-[#EDE8DF]/10 bg-[#0d0f0f] px-[clamp(20px,4vw,56px)] pt-[clamp(4.5rem,9vh,7rem)] pb-10 text-[#EDE8DF]"
    >
      <div className="mx-auto w-full max-w-[1540px]">
        <div className="flex items-center justify-end font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10px] tracking-[0.22em] uppercase text-[#EDE8DF]/45">
          <span>0/4 Contact</span>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Editorial Lead + Quiet Quick Links */}
          <div className="flex flex-col justify-between lg:col-span-6">
            <div>
              <h2 className="max-w-lg font-['Archivo','Helvetica_Neue',Arial,sans-serif] text-[clamp(2rem,3.6vw,3.1rem)] font-semibold leading-[1.06] tracking-[-0.028em] text-[#EDE8DF]">
                Have a strategy worth testing?
              </h2>
              <p className="mt-4 max-w-md text-[15px] leading-[1.6] text-[#EDE8DF]/55">
                Reach out with custom signal ideas, execution rules, or instrument requests.
              </p>
            </div>

            <nav
              aria-label="Footer navigation"
              className="mt-8 flex flex-wrap items-center gap-6 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[11px] tracking-[0.14em] uppercase text-[#EDE8DF]/50"
            >
              <a
                href="#top"
                onClick={(e) => handleNavClick(e, 'top')}
                data-cursor="hover"
                className="transition-colors duration-150 hover:text-[#EDE8DF]"
              >
                Home
              </a>
              <a
                href="#capital"
                onClick={(e) => handleNavClick(e, 'capital')}
                data-cursor="hover"
                className="transition-colors duration-150 hover:text-[#EDE8DF]"
              >
                About
              </a>
              <a
                href="#method"
                onClick={(e) => handleNavClick(e, 'method')}
                data-cursor="hover"
                className="transition-colors duration-150 hover:text-[#EDE8DF]"
              >
                Backtest
              </a>
            </nav>
          </div>

          {/* Minimal Talk-to-Us Form Card */}
          <div className="w-full lg:col-span-6 lg:ml-auto lg:max-w-[30rem]">
            <div className="meridian-card rounded-[18px] border border-[#EDE8DF]/12 border-t-[#EDE8DF]/20 bg-[#141818]/95 p-5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.68)] sm:p-6">
              {savedId !== null ? (
                <div className="py-6 text-center">
                  <p className="font-['Archivo','Helvetica_Neue',Arial,sans-serif] text-[17px] font-semibold text-[#EDE8DF]">
                    {typeof savedId === 'number'
                      ? `Message #${savedId} saved — thank you.`
                      : 'Message saved — thank you.'}
                  </p>
                  <p className="mt-1.5 text-[13px] text-[#EDE8DF]/55">
                    Stored in SQLite (backend/data/contact.db).
                  </p>
                  <button
                    type="button"
                    data-cursor="hover"
                    onClick={() => setSavedId(null)}
                    className="mt-5 cursor-pointer rounded-full border border-[#EDE8DF]/20 px-4 py-1.5 text-[12px] font-medium text-[#EDE8DF]/80 transition-colors duration-150 hover:border-[#EDE8DF]/40 hover:text-[#EDE8DF]"
                  >
                    Send another
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="contact-email"
                      className="block font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10px] tracking-[0.16em] uppercase text-[#EDE8DF]/50"
                    >
                      Email
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      value={email}
                      disabled={submitting}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="mt-1.5 w-full rounded-[10px] border border-[#EDE8DF]/10 bg-[#0d0f0f] px-3.5 py-2.5 text-[13.5px] text-[#EDE8DF] placeholder:text-[#EDE8DF]/30 focus:border-[#EDE8DF]/35 focus:outline-none disabled:opacity-50"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="contact-message"
                      className="block font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10px] tracking-[0.16em] uppercase text-[#EDE8DF]/50"
                    >
                      Note
                    </label>
                    <textarea
                      id="contact-message"
                      rows={3}
                      value={message}
                      disabled={submitting}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Share your strategy or feedback..."
                      className="mt-1.5 w-full resize-none rounded-[10px] border border-[#EDE8DF]/10 bg-[#0d0f0f] px-3.5 py-2.5 text-[13.5px] text-[#EDE8DF] placeholder:text-[#EDE8DF]/30 focus:border-[#EDE8DF]/35 focus:outline-none disabled:opacity-50"
                    />
                  </div>

                  {formError && (
                    <p role="alert" className="text-[12px] text-[#E28A8A]">
                      {formError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    data-cursor="hover"
                    className="w-full cursor-pointer rounded-full bg-[#EDE8DF] px-5 py-2.5 font-['Archivo','Helvetica_Neue',Arial,sans-serif] text-[13.5px] font-semibold text-[#0d0f0f] transition-[background-color,opacity,transform] duration-150 hover:bg-[#EDE8DF]/90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submitting ? 'Sending…' : 'Send note'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* Monumental Muted Wordmark */}
        <div
          aria-hidden="true"
          className="mt-14 select-none overflow-hidden font-['Archivo','Helvetica_Neue',Arial,sans-serif] text-[clamp(3.6rem,13.5vw,11.5rem)] font-extrabold leading-[0.86] tracking-[-0.04em] text-[#EDE8DF]/[0.06]"
        >
          MERIDIAN
        </div>

        {/* Bottom Colophon */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#EDE8DF]/10 pt-5 text-[12px] text-[#EDE8DF]/55">
          <div className="flex items-center gap-3">
            <img src={meridianLogo} alt="" aria-hidden="true" className="h-4 w-auto opacity-80" />
            <span>SMA backtester designed by EskraS</span>
          </div>

          <div className="flex items-center gap-5 font-['Spline_Sans_Mono',ui-monospace,monospace] text-[10.5px] tracking-[0.12em] uppercase text-[#EDE8DF]/45">
            <button
              type="button"
              data-cursor="hover"
              onClick={() => smoothScrollTo(0)}
              className="cursor-pointer transition-colors duration-150 hover:text-[#EDE8DF]"
            >
              Back to top ↑
            </button>
            <span>© 2026 Meridian</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
