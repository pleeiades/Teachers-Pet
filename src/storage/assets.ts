import { db } from './db.ts'
import { ASSET_TYPES, type AssetType } from './types.ts'

export const MAX_ASSET_BYTES = 20 * 1024 * 1024
const DAY = 24 * 60 * 60 * 1000

export async function sha256(bytes: BufferSource): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Reads the type from the contents, because a file's name or label can be wrong. */
export function detectType(bytes: ArrayBuffer): AssetType | null {
  const b = new Uint8Array(bytes, 0, Math.min(12, bytes.byteLength))
  const starts = (offset: number, ...expected: number[]) => expected.every((v, i) => b[offset + i] === v)
  if (starts(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png'
  if (starts(0, 0xff, 0xd8, 0xff)) return 'image/jpeg'
  if (starts(0, 0x52, 0x49, 0x46, 0x46) && starts(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp'
  if (starts(0, 0x49, 0x44, 0x33)) return 'audio/mpeg'
  if (b[0] === 0xff && b[1] !== undefined && (b[1] & 0xe6) === 0xe2) return 'audio/mpeg'
  return null
}

/** Stores a picture or sound and returns the ID to keep in the work that uses it. */
export async function saveAsset(blob: Blob): Promise<string> {
  if (blob.size > MAX_ASSET_BYTES) throw new Error('This file is too large to store.')
  const bytes = await blob.arrayBuffer()
  const type = detectType(bytes)
  if (!type) throw new Error(`Only these types can be stored: ${ASSET_TYPES.join(', ')}`)
  const id = await sha256(bytes)
  await db.assets.put({ id, type, bytes, touchedAt: Date.now() })
  return id
}

/**
 * Removes pictures and sounds nothing uses. The one-day wait protects a picture
 * that was just added but isn't in saved work yet, and work whose deletion may
 * still be undone.
 */
export async function removeUnusedAssets(now = Date.now()): Promise<number> {
  return db.transaction('rw', db.items, db.assets, async () => {
    const used = new Set(await db.items.orderBy('assetIds').uniqueKeys())
    const old = await db.assets.where('touchedAt').below(now - DAY).primaryKeys()
    const unused = old.filter((id) => !used.has(id))
    await db.assets.bulkDelete(unused)
    return unused.length
  })
}
