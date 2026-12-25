import { AssetImage } from '../../storage/AssetImage.tsx'
import type { StoryLayout } from './model.ts'
import { fitText, type Slot } from './sheets.ts'

/** One printed sheet. Every size inside is relative to its width, so the preview matches the print. */
export function StorySheet({
  slots,
  title,
  layout,
  credit,
}: {
  slots: Slot[]
  title: string
  layout: StoryLayout
  credit: boolean
}) {
  return (
    <div className="story-sheet-frame">
      <div className="story-sheet" data-per-sheet={layout.perSheet} data-lettering={layout.lettering}>
        {slots.map((slot) => {
          const isTitle = slot.kind === 'title'
          const image = isTitle ? slot.image : slot.page.image
          const words = isTitle ? title : slot.page.sentence.trim()
          const points = fitText(words, layout, Boolean(image), isTitle ? 1.4 : 1)
          return (
            <div key={isTitle ? 'title' : slot.page.id} className="story-slot">
              {image && (
                <div className="story-slot-photo">
                  <AssetImage id={image} alt="" className="h-full w-full object-contain" />
                </div>
              )}
              {words && (
                <p className={isTitle ? 'font-bold' : undefined} style={{ fontSize: `calc(${points} * var(--pt))` }}>
                  {words}
                </p>
              )}
              {!isTitle && <span className="story-slot-number">{slot.number}</span>}
            </div>
          )
        })}
        {credit && (
          <p className="story-credit">
            Pictograms by Sergio Palao for ARASAAC (arasaac.org), property of the Government of Aragón, CC BY-NC-SA.
          </p>
        )}
      </div>
    </div>
  )
}
