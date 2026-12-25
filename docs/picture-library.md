# Picture library

The app uses its own copy of ARASAAC's English pictograms, so a teacher's searches never go to ARASAAC.

| Part | Where it lives | Made by |
| --- | --- | --- |
| Search index: each picture's number, names and tags | `src/library/pictures.json`, built into the app | `npm run library:index` |
| Fingerprints: the approved version of each picture | `scripts/picture-fingerprints.txt` | `npm run library:approve` |
| Pictures: 13,825 PNGs, 500 pixels wide, about 220 MB | `library/pictures`, not in this repository | `npm run library` |

The index leaves out the 122 pictures ARASAAC flags for sex or violence. The flags may miss some, so a
teacher always chooses each picture.

## How a search works

1. The search runs on the device, using the index. It works offline.
2. The browser loads the matching pictures from `/library/pictures/<number>.png` on the app's own address.
3. The chosen picture is saved on the device with the work, so the work opens offline.

The web host can see which picture numbers are requested, as any host can. It never gets the words typed.

## If ARASAAC were broken into

A stranger could change ARASAAC's files, so every picture goes through these checks before it is saved:

1. **It must match its approved fingerprint.** `scripts/picture-fingerprints.txt` holds the SHA-256 of each
   file we have accepted. A picture that has changed since then is refused, whatever the change.
2. **It is rebuilt from its pixels.** `scripts/clean-png.ts` checks every part of the file and writes a new one
   holding only the size, colours and pixels. Hidden data is dropped, and anything malformed is refused.
3. **The app checks its type** before saving it with a teacher's work. The security policy stops a picture
   from running as code.

This is stronger than a virus scan, which only recognises attacks it has seen before.

No check here can tell whether a picture is *suitable*. A fingerprint shows that a picture is unchanged, not
that it was right when approved. That still relies on ARASAAC's flags and on the teacher choosing it.

## Update the pictures

1. Run `npm run library:index` to pick up new pictures, and review the change to the index.
2. Run `npm run library:approve` to copy and fingerprint the new ones.
3. If `npm run library` refuses a picture because it changed, look at ARASAAC's new version first. Then
   approve it by number, such as `npm run library:approve -- 2517`.

Never edit the fingerprints by hand to get past a refusal.

## Recorded words

Boards say library words in Olivia, an Australian voice from Amazon Polly. There are about 16,000 short MP3s in
`library/voice/olivia`, and they aren't in this repository either.

- They cover every picture's names, plus the classroom words in `src/speech/moreWords.ts`. **Never add a word a
  teacher typed**, because it could be a child's name.
- Each file is named by a code made from its word, so the app can find it without a second list. The app looks
  the word up on the device first. The web host sees which code is loaded, and could work out the public word.
- Words said two ways, such as "tear", have two recordings. `src/speech/twoWays.ts` gives the pronunciations and
  the pictures that go with each.

To record new or changed words, on a computer signed in to AWS:

```sh
npm run voice:list
node scripts/record-voice.mjs library/voice-list.json library/voice/olivia
```

Finished words are skipped. To change how a word sounds, delete its file first. Every word together cost about
US$2.80 in December 2026.

## Hosting

Serve `library/pictures` and `library/voice` at `/library/pictures/` and `/library/voice/` on the same address
as the app. Use `image/png` and `audio/mpeg`, a long cache time, and a real 404 for a missing file. `npm run dev` and `npm run preview` do this already.

## Licence

The pictograms were created by Sergio Palao for [ARASAAC](https://arasaac.org) and are the property of the
Government of Aragón. They are shared under
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), and so is the index made from them.

- Keep the credit in the app's footer and on every PDF that uses a pictogram.
- They can't be used in anything sold or paid for.
- They stay out of this repository because pictures can't easily be removed from its history later.
