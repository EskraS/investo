import { useEffect, useRef, useState } from 'react'

/**
 * Custom DOM-rendered ticker dropdown that keeps pointer events inside the browser
 * so CustomCursor never freezes over an OS-native <select> popup.
 */
export default function TickerDropdown({
  id,
  options,
  value,
  onChange,
  disabled = false,
  variant = 'well',
  ariaLabel = 'Select ticker',
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const selected = options.find((opt) => opt.value === value) || options[0]

  useEffect(() => {
    if (!open) return

    function handlePointerDown(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false)
      }
    }

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setOpen(false)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  function handleSelect(val) {
    onChange(val)
    setOpen(false)
  }

  const isPill = variant === 'pill'

  return (
    <div ref={rootRef} className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled}
        data-cursor="hover"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={
          isPill
            ? 'inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#EDE8DF]/12 bg-[#141818] py-1.5 pr-2.5 pl-3 text-[11.5px] font-medium text-[#EDE8DF]/80 transition-colors duration-150 hover:border-[#EDE8DF]/24 hover:text-[#EDE8DF] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50'
            : 'flex w-full cursor-pointer items-center justify-between gap-2 bg-transparent text-left font-["Archivo","Helvetica_Neue",Arial,sans-serif] text-[14.5px] font-medium text-[#EDE8DF] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50'
        }
      >
        <span className="truncate">
          {isPill ? selected.symbol : `${selected.symbol} — ${selected.name}`}
        </span>
        <svg
          width={isPill ? 12 : 15}
          height={isPill ? 12 : 15}
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 text-[#EDE8DF]/50 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        >
          <path
            d="M4.5 6.25L8 9.75L11.5 6.25"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className={`meridian-scroll absolute z-50 mt-2 max-h-[260px] overflow-y-auto rounded-[14px] border border-[#EDE8DF]/16 bg-[#141818]/98 p-1.5 shadow-[0_24px_50px_-12px_rgba(0,0,0,0.85)] backdrop-blur-xl ${
            isPill ? 'left-0 w-[230px]' : 'right-0 left-0'
          }`}
        >
          {options.map((opt) => {
            const active = opt.value === value
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                data-cursor="hover"
                onClick={() => handleSelect(opt.value)}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-[9px] px-2.5 py-2 text-left text-[12.5px] transition-colors duration-100 ${
                  active
                    ? 'bg-[#EDE8DF]/14 font-medium text-[#EDE8DF]'
                    : 'text-[#EDE8DF]/70 hover:bg-[#EDE8DF]/[0.07] hover:text-[#EDE8DF]'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <span className="font-['Spline_Sans_Mono',ui-monospace,monospace] text-[11px] font-medium text-[#EDE8DF]">
                    {opt.symbol}
                  </span>
                  <span className="truncate text-[11.5px] text-[#EDE8DF]/55">{opt.name}</span>
                </span>
                {active && (
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                    className="shrink-0 text-[#EDE8DF]"
                  >
                    <path
                      d="M3.5 8.5L6.5 11.5L12.5 5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
