import { useEffect, useState } from 'react'
import { useT } from '../lib/i18n'

/** A plain link that puts some text on the clipboard and says so for a moment. */
export function Copy({ label, text }: { label: string; text: string }) {
  const t = useT()
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const id = setTimeout(() => setCopied(false), 1600)
    return () => clearTimeout(id)
  }, [copied])

  function copy() {
    // no clipboard (an old browser, no permission): show the text, ready to copy by hand
    const byHand = () => window.prompt(label, text)
    if (!navigator.clipboard) return byHand()
    navigator.clipboard.writeText(text).then(() => setCopied(true), byHand)
  }

  return (
    <a href="#" onClick={(e) => { e.preventDefault(); copy() }} aria-live="polite">
      {copied ? t.copied : label}
    </a>
  )
}
