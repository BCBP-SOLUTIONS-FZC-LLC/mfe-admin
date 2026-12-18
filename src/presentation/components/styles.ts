// Shared look of the admin screens, from the dashboard's Aura tokens: a card, a data table inside it, and
// the pill buttons. One place, so every screen matches.
export const card = 'rounded-[18px] border border-white/70 bg-aura-surface shadow-dash'
export const tableWrap = `${card} overflow-x-auto`
export const table = 'w-full min-w-[48rem] border-collapse text-start text-sm'
export const th = 'px-3 py-3 text-start text-xs font-semibold uppercase tracking-wide text-aura-muted'
export const tr = 'border-t border-aura-border transition-colors hover:bg-aura-hover'
export const td = 'px-3 py-3 align-middle'
export const tdMessage = 'px-4 py-8 text-center text-aura-muted'
// Fields as in the product reference: white, a thin border, a 6px radius, the border turns to the brand colour
// on focus, and the placeholder is a lighter grey than the value (full opacity, normal weight).
export const input =
  'w-full rounded-md border border-aura-border bg-aura-surface px-3 py-2 text-sm font-normal text-aura-text outline-none ring-1 ring-transparent placeholder:font-normal placeholder:text-aura-placeholder placeholder:opacity-100 focus:border-aura-primary focus:ring-aura-primary/20'
// A card's header as in the reference: transparent, a faint rule under it, the title on the start side and the
// card's controls (search, filters) on the end side, wrapping on a narrow screen.
export const cardHeader = 'flex flex-wrap items-center justify-between gap-2 border-b border-aura-border px-5 py-4'
export const cardTitle = 'text-base font-bold text-aura-text'
export const btnPrimary =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-aura-primary px-4 py-2 text-sm font-semibold text-white shadow-login-btn transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none'
/** The Filters button: the outline button with the filter colour on its text and border. */
export const btnFilter =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--shell-filter-color,#8b5cf6)] bg-aura-surface px-3 py-1.5 text-sm font-medium text-[var(--shell-filter-color,#8b5cf6)] transition-colors hover:bg-aura-hover disabled:cursor-not-allowed disabled:opacity-50'
export const btnOutline =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-aura-border bg-aura-surface px-3 py-1.5 text-sm font-medium text-aura-text transition-colors hover:bg-aura-hover disabled:cursor-not-allowed disabled:opacity-50'
/** The compact destructive button: the size of btnOutline, in the danger fill (Remove in a row). */
export const btnDangerSm =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--shell-danger-bg,#f03773)] bg-[var(--shell-danger-bg,#f03773)] px-3 py-1.5 text-sm font-medium text-white transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50'
/** Export: the shell's accent fill. */
export const btnAccent =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--shell-accent-bg,#3dac89)] px-4 py-2 text-sm font-semibold text-white transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50'
export const btnDanger =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--shell-danger-bg,#f03773)] px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50'
