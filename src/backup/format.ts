/** The encrypted container around a backup. See docs/backup-format.md. */
const MAGIC = new TextEncoder().encode('TPBACKUP')
const VERSION = 1
const SALT_AT = 13
const IV_AT = 29
const HEADER_BYTES = 41

export const ITERATIONS = 600_000
/** Stops a crafted file from freezing the device while the key is worked out. */
const MAX_ITERATIONS = 5_000_000
export const MAX_BACKUP_BYTES = 500 * 1024 * 1024

type Problem = 'not-a-backup' | 'newer-version' | 'wrong-words' | 'damaged' | 'too-large'

export class BackupError extends Error {
  readonly problem: Problem
  constructor(problem: Problem, options?: ErrorOptions) {
    super(problem, options)
    this.name = 'BackupError'
    this.problem = problem
  }
}

export interface BackupKey {
  key: CryptoKey
  salt: Uint8Array<ArrayBuffer>
}

/** Phones add capitals and stray spaces, so neither counts. */
export function tidyWords(words: string): string {
  return words.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
}

async function deriveKey(words: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const secret = new TextEncoder().encode(tidyWords(words))
  const material = await crypto.subtle.importKey('raw', secret, 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false, // The key can be used but never read back out.
    ['encrypt', 'decrypt'],
  )
}

export async function makeBackupKey(words: string): Promise<BackupKey> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return { key: await deriveKey(words, salt, ITERATIONS), salt }
}

export async function seal(contents: BufferSource, { key, salt }: BackupKey): Promise<Blob> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const header = new Uint8Array(HEADER_BYTES)
  header.set(MAGIC)
  header[8] = VERSION
  new DataView(header.buffer).setUint32(9, ITERATIONS)
  header.set(salt, SALT_AT)
  header.set(iv, IV_AT)
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: header }, key, contents)
  return new Blob([header, sealed], { type: 'application/octet-stream' })
}

/** Checks what can be seen without the words, so a wrong file is caught before asking for them. */
export async function checkHeader(file: Blob): Promise<void> {
  if (file.size > MAX_BACKUP_BYTES) throw new BackupError('too-large')
  const header = new Uint8Array(await file.slice(0, HEADER_BYTES).arrayBuffer())
  if (header.length < HEADER_BYTES || !MAGIC.every((byte, i) => header[i] === byte)) {
    throw new BackupError('not-a-backup')
  }
  if (header[8]! > VERSION) throw new BackupError('newer-version')
  const iterations = new DataView(header.buffer).getUint32(9)
  if (header[8] !== VERSION || iterations < ITERATIONS || iterations > MAX_ITERATIONS) {
    throw new BackupError('damaged')
  }
}

export async function open(file: Blob, words: string): Promise<ArrayBuffer> {
  await checkHeader(file)
  const bytes = await file.arrayBuffer()
  const header = new Uint8Array(bytes.slice(0, HEADER_BYTES))
  const iterations = new DataView(header.buffer).getUint32(9)
  const key = await deriveKey(words, header.slice(SALT_AT, IV_AT), iterations)
  try {
    return await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: header.slice(IV_AT), additionalData: header },
      key,
      new Uint8Array(bytes, HEADER_BYTES),
    )
  } catch (cause) {
    // Encryption can't tell wrong words from an altered file, so the message covers both.
    throw new BackupError('wrong-words', { cause })
  }
}
