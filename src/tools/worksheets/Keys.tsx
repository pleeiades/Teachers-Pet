import { useState, type PointerEvent } from 'react'
import { Glyph } from './Glyph.tsx'
import { labelOf, sameStamp } from './look.ts'
import type { Look, Stamp } from './model.ts'

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']
const OPERATIONS = ['+', '−', '×', '÷']
/** In the order children learn it, not the order on a computer's keyboard. */
const ALPHABET = [...'abcdefghijklmnopqrstuvwxyz']
const PUNCTUATION = ['.', ',', '?', '!', '’', '“', '”']
const TICKS = ['✓', '✗', '○', '●', '—']
/** Few enough to see at once on a phone. The rest are a press away, because dragging a word can't also scroll. */
const WORDS_AT_ONCE = 12
const PICTURES_AT_ONCE = 10

export interface KeyProps {
  look: Look
  /** The symbol waiting for a place on the page. */
  picked: Stamp | null
  onDragKey: (event: PointerEvent, stamp: Stamp) => void
  onPressKey: (stamp: Stamp, withKeyboard: boolean) => void
}

function Key({ symbol, picture, look, picked, className = '', onDragKey, onPressKey }: KeyProps & Stamp & { className?: string }) {
  const stamp = { symbol, picture }
  return (
    <button
      className={`key ${className}`}
      aria-label={labelOf(stamp)}
      aria-pressed={sameStamp(picked, stamp)}
      onPointerDown={(event) => onDragKey(event, stamp)}
      onClick={(event) => onPressKey(stamp, event.detail === 0)}
    >
      <Glyph symbol={symbol} picture={picture} font={look.font} />
      {picture && <span className="key-name">{symbol}</span>}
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
  const { showing, next } = useGroups(words, WORDS_AT_ONCE)
  if (words.length === 0) {
    return <p className="keypad-empty">There are no words yet. Press More, then “Keypads, font and colour” to type some.</p>
  }
  return (
    <>
      {showing.map((word) => (
        <Key key={word} symbol={word} className="key-word" {...props} />
      ))}
      {next && (
        <button className="key key-word" onClick={next}>
          More words
        </button>
      )}
    </>
  )
}

export function PictureKeys(props: KeyProps) {
  const { pictures = [] } = props.look
  const { showing, next } = useGroups(pictures, PICTURES_AT_ONCE)
  if (pictures.length === 0) {
    return <p className="keypad-empty">There are no pictures yet. Press More, then “Keypads, font and colour” to choose some.</p>
  }
  return (
    <>
      {showing.map(({ name, picture }) => (
        <Key key={picture.image} symbol={name} picture={picture} className="key-picture" {...props} />
      ))}
      {next && (
        <button className="key key-more" onClick={next}>
          More pictures
        </button>
      )}
    </>
  )
}

/** Part of a long list, and a way to the next part if there is one. */
function useGroups<T>(all: T[], atOnce: number): { showing: T[]; next: (() => void) | null } {
  const [wanted, setWanted] = useState(0)
  const groups = Math.max(1, Math.ceil(all.length / atOnce))
  const group = Math.min(wanted, groups - 1)
  return {
    showing: all.slice(group * atOnce, (group + 1) * atOnce),
    next: groups > 1 ? () => setWanted((group + 1) % groups) : null,
  }
}
