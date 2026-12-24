import { useEffect, useState } from 'react'
import { db } from './db.ts'

/** Shows a stored picture. Pass an empty `alt` where the words are already beside it. */
export function AssetImage({ id, alt, className }: { id: string; alt: string; className?: string }) {
  const [url, setUrl] = useState<string>()

  useEffect(() => {
    let current: string | undefined
    let gone = false
    void db.assets.get(id).then((asset) => {
      if (!asset || gone) return
      current = URL.createObjectURL(new Blob([asset.bytes], { type: asset.type }))
      setUrl(current)
    })
    return () => {
      gone = true
      setUrl(undefined)
      if (current) URL.revokeObjectURL(current)
    }
  }, [id])

  return url ? <img src={url} alt={alt} className={className} /> : null
}
