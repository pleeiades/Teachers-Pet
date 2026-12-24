# Backup file, version 1

A `.tpbackup` file is a 41-byte header followed by encrypted contents. Numbers are big-endian.

| Bytes | Contents |
| --- | --- |
| 0–7 | `TPBACKUP` in ASCII |
| 8 | Container version, 1 |
| 9–12 | PBKDF2 rounds, from 600,000 to 5,000,000 |
| 13–28 | Salt |
| 29–40 | AES-GCM nonce, new for every file |
| 41 onwards | Encrypted contents, ending with the 16-byte tag |

**Key:** PBKDF2 with SHA-256, giving a 256-bit AES-GCM key. The secret words are first normalised to NFKC,
trimmed, reduced to single spaces and made lower case. The whole header is the additional authenticated
data, so changing any of it stops the file opening.

**Contents once decrypted:**

1. Four bytes giving the manifest's length.
2. The manifest, as UTF-8 JSON.
3. The bytes of each picture and sound, in the manifest's order, with nothing after them.

The manifest holds `schema`, `createdAt`, `students`, `items` and `assets`. Its exact shape is in
`src/backup/contents.ts`, and each tool's part is in that tool's `model.ts`.

## Checks on restore

The whole file is refused if any check fails: size, versions, every field, unknown fields, repeated IDs,
missing pictures or students, each picture's type and SHA-256, and whether the browser can draw it. Restoring
is one database transaction, so it either all happens or none of it does.

## The remembered key

After the first backup, the device keeps the derived key and its salt so later backups need no words. The
browser won't export that key. Someone with access to the browser profile could use it to open a backup made
with the same words, but they could already read the saved work beside it.
