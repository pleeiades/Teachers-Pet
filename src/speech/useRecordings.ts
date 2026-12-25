import { useEffect, useMemo, useState } from 'react'
import { db } from '../storage/db.ts'

/** Loads stored recordings ahead of time, so they play the moment they're tapped. Gives each one's address by asset ID. */
export function useRecordings(assetIds: readonly (string | null)[]): ReadonlyMap<string, string> {
  const [addresses, setAddresses] = useState<ReadonlyMap<string, string>>(new Map())
  const joined = useMemo(() => [...new Set(assetIds)].filter((id) => id !== null).sort().join(' '), [assetIds])

  useEffect(() => {
    const made = new Map<string, string>()
    let gone = false
    const ids = joined ? joined.split(' ') : []
    void db.assets.bulkGet(ids).then((assets) => {
      if (gone) return
      for (const asset of assets) {
        if (asset) made.set(asset.id, URL.createObjectURL(new Blob([asset.bytes], { type: asset.type })))
      }
      setAddresses(made)
    })
    return () => {
      gone = true
      made.forEach((address) => URL.revokeObjectURL(address))
    }
  }, [joined])

  return addresses
}
