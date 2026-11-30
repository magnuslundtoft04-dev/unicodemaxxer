// One of the settings: a small label over a row of plain-text options.
//
//   level
//   basic  mid  maxx

interface Props<T extends string | number> {
  label: string
  options: { value: T; label: string; tone?: string }[]
  value: T
  onChange: (v: T) => void
  disabled?: boolean
}

export function Pick<T extends string | number>({ label, options, value, onChange, disabled }: Props<T>) {
  return (
    <div className={'pick' + (disabled ? ' disabled' : '')} role="group" aria-label={label}>
      <span className="pick-label">{label}</span>
      <span className="pick-opts">
        {options.map((o) =>
          o.value === value ? (
            <b key={String(o.value)} className={o.tone} aria-current="true">
              {o.label}
            </b>
          ) : (
            <a
              key={String(o.value)}
              href="#"
              className={[o.tone, disabled ? 'off' : ''].filter(Boolean).join(' ') || undefined}
              aria-disabled={disabled || undefined}
              onClick={(e) => {
                e.preventDefault()
                if (!disabled) onChange(o.value)
              }}
            >
              {o.label}
            </a>
          ),
        )}
      </span>
    </div>
  )
}
