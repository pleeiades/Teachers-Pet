import { useState } from 'react'
import { attempt } from '../../app/toast.ts'

/**
 * Saves a text box on every change. What was typed stays on screen until the
 * saved copy catches up, so quick typing never jumps back.
 */
export function useDraft(saved: string, save: (value: string) => Promise<void>, failed: string) {
  const [draft, setDraft] = useState<string | null>(null)
  const [focused, setFocused] = useState(false)
  if (!focused && draft !== null && draft === saved) setDraft(null)

  return {
    value: draft ?? saved,
    onChange: (event: { target: { value: string } }) => {
      const { value } = event.target
      setDraft(value)
      void attempt(() => save(value), failed)
    },
    onFocus: () => setFocused(true),
    onBlur: () => {
      setFocused(false)
      // A title can't be blank, so clearing it brings back the last one saved.
      if (!draft?.trim() && saved.trim()) setDraft(null)
    },
  }
}
