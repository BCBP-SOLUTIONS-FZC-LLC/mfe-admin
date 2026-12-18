// A side drawer for the detail of one row (the audit entry): a modal dialog that slides in from the end
// edge, labelled, closed by Escape or its Close button, with focus kept inside it and returned to what
// opened it. It covers the page's controls, so it is modal like Dialog, not a floating panel.
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { useFocusTrap } from '../../shared/hooks/useFocusTrap'

export default function Drawer({ title, subtitle, onClose, children, filters, closeLabel }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode; filters?: boolean; closeLabel?: string }) {
  const titleId = useId()
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(true, ref)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  // The filters' drawer: no padding of its own, a header with a rule and a close button, the form below it (as the dashboard's).
  const FILTER_PANEL = 'flex h-full w-full max-w-xs flex-col border-s border-aura-border bg-aura-surface text-aura-text shadow-2xl'
  return (
    <div className="drawer-scrim fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={filters ? FILTER_PANEL : 'drawer-panel flex h-full w-full max-w-md flex-col overflow-y-auto border-s border-aura-border bg-aura-surface p-6 text-aura-text shadow-2xl'}
      >
        {filters ? (
          <div className="flex shrink-0 items-center justify-between border-b border-aura-border px-5 py-4">
            <h2 id={titleId} className="m-0 text-lg font-bold tracking-tight">
              {title}
            </h2>
            <button type="button" onClick={onClose} aria-label={closeLabel ?? 'Close'} className="-me-1 cursor-pointer rounded-md p-1.5 text-aura-muted hover:bg-aura-hover">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
        ) : (
          <h2 id={titleId} className="text-lg font-semibold">
            {title}
          </h2>
        )}
        {subtitle && <p className="mt-1 text-sm text-aura-muted">{subtitle}</p>}
        <div className={filters ? 'flex min-h-0 flex-1 flex-col' : 'mt-4 flex flex-1 flex-col'}>{children}</div>
      </div>
    </div>
  )
}
