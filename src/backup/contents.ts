import { MAX_ASSET_BYTES, detectType, sha256 } from '../storage/assets.ts'
import { assetId, list, nullable, oneOf, record, text, timestamp, uuid, whole } from '../storage/check.ts'
import { MAX_TITLE } from '../storage/items.ts'
import { ASSET_TYPES, type Asset, type Item, type Student } from '../storage/types.ts'
import { KINDS, assetIdsIn, modelFor } from '../tools/models.ts'
import { BackupError, MAX_BACKUP_BYTES } from './format.ts'

/**
 * Raise this when any tool's model changes, and convert older contents in `unpack`.
 * 2 added a worksheet's look. Older ones need no change, because the look can be left out.
 * 3 added a worksheet's pictures. They can be left out too.
 */
const SCHEMA = 3

export interface BackupContents {
  createdAt: number
  items: Item[]
  students: Student[]
  assets: Omit<Asset, 'touchedAt'>[]
}

const student = record({ id: uuid, name: text(200), createdAt: timestamp, updatedAt: timestamp })

const envelope = record({
  id: uuid,
  kind: oneOf(KINDS),
  title: text(MAX_TITLE),
  studentId: nullable(uuid),
  data: (value) => value,
  createdAt: timestamp,
  updatedAt: timestamp,
})

const manifest = record({
  schema: whole(1, SCHEMA),
  createdAt: timestamp,
  students: list(student, 10_000),
  items: list((value, path): Item => {
    const { data, ...rest } = envelope(value, path)
    const checked = modelFor(rest.kind).check(data, `${path}.data`)
    return { ...rest, data: checked, assetIds: assetIdsIn(rest.kind, checked) } as Item
  }, 50_000),
  /** Each asset's bytes follow the manifest, in this order. */
  assets: list(
    record({ id: assetId, type: oneOf(ASSET_TYPES), length: whole(1, MAX_ASSET_BYTES) }),
    100_000,
  ),
})

/** Layout: 4-byte manifest length, the manifest as JSON, then every asset's bytes. */
export function pack(contents: BackupContents): Uint8Array<ArrayBuffer> {
  const json = new TextEncoder().encode(
    JSON.stringify({
      schema: SCHEMA,
      createdAt: contents.createdAt,
      students: contents.students,
      items: contents.items.map((item) => ({ ...item, assetIds: undefined })),
      assets: contents.assets.map(({ id, type, bytes }) => ({ id, type, length: bytes.byteLength })),
    }),
  )
  const size = contents.assets.reduce((sum, asset) => sum + asset.bytes.byteLength, 4 + json.length)
  if (size > MAX_BACKUP_BYTES - 1024) throw new BackupError('too-large')
  const packed = new Uint8Array(size)
  new DataView(packed.buffer).setUint32(0, json.length)
  packed.set(json, 4)
  let at = 4 + json.length
  for (const asset of contents.assets) {
    packed.set(new Uint8Array(asset.bytes), at)
    at += asset.bytes.byteLength
  }
  return packed
}

/** Reads and checks everything. One bad entry refuses the whole file, and nothing is saved here. */
export async function unpack(packed: ArrayBuffer): Promise<BackupContents> {
  try {
    const jsonLength = new DataView(packed).getUint32(0)
    const raw: unknown = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(packed, 4, jsonLength)),
    )
    if (Number((raw as { schema?: unknown } | null)?.schema) > SCHEMA) throw new BackupError('newer-version')
    const { createdAt, students, items, assets: entries } = manifest(raw, 'backup')

    const assets: BackupContents['assets'] = []
    let at = 4 + jsonLength
    for (const { id, type, length } of entries) {
      if (at + length > packed.byteLength) throw new Error('A picture or sound is cut short')
      const bytes = packed.slice(at, at + length)
      at += length
      if (detectType(bytes) !== type) throw new Error('A picture or sound is not the type it claims')
      if ((await sha256(bytes)) !== id) throw new Error('A picture or sound does not match its ID')
      assets.push({ id, type, bytes })
    }
    if (at !== packed.byteLength) throw new Error('There is extra data at the end')

    requireUnique(items, 'items')
    requireUnique(students, 'students')
    requireUnique(assets, 'assets')
    const assetIds = new Set(assets.map((a) => a.id))
    const studentIds = new Set(students.map((s) => s.id))
    for (const item of items) {
      if (!item.assetIds.every((id) => assetIds.has(id))) throw new Error('A picture or sound is missing')
      if (item.studentId && !studentIds.has(item.studentId)) throw new Error('A student record is missing')
    }
    return { createdAt, students, items, assets }
  } catch (cause) {
    if (cause instanceof BackupError) throw cause
    throw new BackupError('damaged', { cause })
  }
}

function requireUnique(entries: { id: string }[], name: string) {
  if (new Set(entries.map((e) => e.id)).size !== entries.length) throw new Error(`Two ${name} share an ID`)
}
