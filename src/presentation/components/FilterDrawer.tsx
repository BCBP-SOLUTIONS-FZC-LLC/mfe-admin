// The "Filters" button and the drawer it opens from the end edge. The drawer holds the filter form; the
// form calls `close` once the filters are applied or cleared. The button shows how many filters are on.
import { useT } from '@bcbp-solutions-fzc-llc/frontend-sdk/react'
import { useState, type ReactNode } from 'react'
import Drawer from './Drawer'
import { APP_ID } from '../../shared/constants/app'
import { btnFilter } from './styles'

export default function FilterDrawer({ label, active, children }: { label: string; active: number; children: (close: () => void) => ReactNode }) {
  const t = useT(APP_ID)
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return (
    <>
      <button type="button" className={btnFilter} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {label}
        {active > 0 && (
          <span className="rounded-full bg-aura-primary px-1.5 text-xs font-semibold text-white" aria-label={String(active)}>
            {active}
          </span>
        )}
      </button>
      {open && (
        <Drawer title={label} onClose={close} filters closeLabel={t('common.closeFilters')}>
          {children(close)}
        </Drawer>
      )}
    </>
  )
}
