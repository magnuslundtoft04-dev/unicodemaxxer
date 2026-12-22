import { useLayoutEffect, useRef } from 'react'

// MathML comes from our own renderer (escaped), so innerHTML is safe here.
// With `fit`, a formula wider than its box is scaled down to fit (phones).
export function MathView({ mathml, fit }: { mathml: string; fit?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!fit || !el) return
    const box = el.closest('.answer, .target, .tex-out') as HTMLElement | null
    const resize = () => {
      el.style.transform = ''
      const math = el.firstElementChild as HTMLElement | null
      if (!math || !box) return
      const room = box.clientWidth - 8
      const width = math.getBoundingClientRect().width
      if (width > room && width > 0) el.style.transform = `scale(${room / width})`
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [mathml, fit])

  return <span ref={ref} className={fit ? 'math fit' : 'math'} dangerouslySetInnerHTML={{ __html: mathml }} />
}
