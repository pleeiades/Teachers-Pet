import { useState, type PointerEvent } from 'react'
import { Glyph } from './Glyph.tsx'
import { nameOf } from './look.ts'
import type { Look } from './model.ts'

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']
const OPERATIONS = ['+', '−', '×', '÷']
/** In the order children learn it, not the order on a computer's keyboard. */
const ALPHABET = [...'abcdefghijklmnopqrstuvwxyz']
const PUNCTUATION = ['.', ',', '?', '!', '’', '“', '”']
const TICKS = ['✓', '✗', '○', '●', '—']
/** Few enough to see at once on a phone. The rest are a press away, because dragging a word can't also scroll. */
const WORDS_AT_ONCE = 12

export interface KeyProps {
  look: Look
  /** The symbol waiting for a place on the page. */
  picked: string | null
  onDragKey: (event: PointerEvent, symbol: string) => void
  onPressKey: (symbol: string, withKeyboard: boolean) => void
}

function Key({ symbol, look, picked, className = '', onDragKey, onPressKey }: KeyProps & { symbol: string; className?: string }) {
  return (
    <button
      className={`key ${className}`}
      aria-label={nameOf(symbol)}
      aria-pressed={symbol === picked}
      onPointerDown={(event) => onDragKey(event, symbol)}
      onClick={(event) => onPressKey(symbol, event.detail === 0)}
    >
      <Glyph symbol={symbol} font={look.font} />
    </button>
  )
}

export function MathsKeys(props: KeyProps) {
  return (
    <>
      {DIGITS.map((digit) => (
        <Key key={digit} symbol={digit} {...props} />
      ))}
      {OPERATIONS.map((operation) => (
        <Key key={operation} symbol={operation} className="key-tinted key-operation" {...props} />
      ))}
      <Key symbol="=" {...props} />
    </>
  )
}

export function LetterKeys(props: KeyProps) {
  const [capitals, setCapitals] = useState(false)
  return (
    <>
      {ALPHABET.map((letter) => (
        <Key key={letter} symbol={capitals ? letter.toUpperCase() : letter} {...props} />
      ))}
      {PUNCTUATION.map((mark) => (
        <Key key={mark} symbol={mark} className="key-tinted" {...props} />
      ))}
      <button className="key key-wide" aria-pressed={capitals} onClick={() => setCapitals(!capitals)}>
        Capitals
      </button>
    </>
  )
}

export function TickKeys(props: KeyProps) {
  return TICKS.map((tick) => <Key key={tick} symbol={tick} {...props} />)
}

export function WordKeys(props: KeyProps) {
  const { words } = props.look
  const [wanted, setWanted] = useState(0)
  const groups = Math.ceil(words.length / WORDS_AT_ONCE)
  const group = Math.min(wanted, Math.max(0, groups - 1))
  if (words.length === 0) {
    return <p className="keypad-empty">There are no words yet. Press More, then “Keypads, font and colour” to type some.</p>
  }
  return (
    <>
      {words.slice(group * WORDS_AT_ONCE, (group + 1) * WORDS_AT_ONCE).map((word) => (
        <Key key={word} symbol={word} className="key-word" {...props} />
      ))}
      {groups > 1 && (
        <button className="key key-word" onClick={() => setWanted((group + 1) % groups)}>
          More words
        </button>
      )}
    </>
  )
}
