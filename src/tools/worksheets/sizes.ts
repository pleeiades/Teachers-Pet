/** Digit heights in millimetres on A4, written as a share of the page's width. */
const onA4 = (millimetres: number) => millimetres / 210

export const SIZES = [
  { label: 'XS', name: 'Extra small', share: onA4(4) },
  { label: 'S', name: 'Small', share: onA4(6) },
  { label: 'M', name: 'Medium', share: onA4(8.5) },
  { label: 'L', name: 'Large', share: onA4(12) },
  { label: 'XL', name: 'Extra large', share: onA4(18) },
] as const

export const DEFAULT_SIZE = SIZES[2].share
