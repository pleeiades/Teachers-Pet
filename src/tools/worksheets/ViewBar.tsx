import { backIcon, minusIcon, nextIcon, plusIcon } from './icons.tsx'

export const ZOOMS = [0.5, 0.75, 1, 1.5, 2, 3] as const

interface Props {
  page: number
  pages: number
  zoom: number
  onPage: (page: number) => void
  onZoom: (zoom: number) => void
}

export function ViewBar({ page, pages, zoom, onPage, onZoom }: Props) {
  const smaller = ZOOMS.findLast((step) => step < zoom)
  const larger = ZOOMS.find((step) => step > zoom)
  return (
    <div className="view-bar">
      {pages > 1 && (
        <div className="view-group">
          <button className="bar-button" aria-label="Previous page" disabled={page === 0} onClick={() => onPage(page - 1)}>
            {backIcon}
          </button>
          <span role="status" className="px-1 whitespace-nowrap">
            Page {page + 1} of {pages}
          </span>
          <button className="bar-button" aria-label="Next page" disabled={page === pages - 1} onClick={() => onPage(page + 1)}>
            {nextIcon}
          </button>
        </div>
      )}
      <div className="view-group">
        <button className="bar-button" aria-label="Zoom out" disabled={!smaller} onClick={() => smaller && onZoom(smaller)}>
          {minusIcon}
        </button>
        <button className="bar-button" aria-label="Zoom in" disabled={!larger} onClick={() => larger && onZoom(larger)}>
          {plusIcon}
        </button>
      </div>
    </div>
  )
}
