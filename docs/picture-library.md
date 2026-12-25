# Picture library

The app uses its own copy of ARASAAC's English pictograms, so a teacher's searches never go to ARASAAC.

| Part | Where it lives | Made by |
| --- | --- | --- |
| Search index: each picture's number, names and tags | `src/library/pictures.json`, built into the app | `npm run library:index` |
| Pictures: 13,825 PNGs, 500 pixels wide, about 330 MB | `library/pictures`, not in this repository | `npm run library` |

The index leaves out the 122 pictures ARASAAC flags for sex or violence. The flags may miss some, so a
teacher always chooses each picture.

## How a search works

1. The search runs on the device, using the index. It works offline.
2. The browser loads the matching pictures from `/library/pictures/<number>.png` on the app's own address.
3. The chosen picture is saved on the device with the work, so the work opens offline.

The web host can see which picture numbers are requested, as any host can. It never gets the words typed.

## Hosting

Serve `library/pictures` at `/library/pictures/` on the same address as the app. Use `image/png`, a long
cache time, and a real 404 for a missing picture. `npm run dev` and `npm run preview` do this already.

Run `npm run library:index` before copying, to pick up new pictures. Review the change like any other.

## Licence

The pictograms were created by Sergio Palao for [ARASAAC](https://arasaac.org) and are the property of the
Government of Aragón. They are shared under
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), and so is the index made from them.

- Keep the credit in the app's footer and on every PDF that uses a pictogram.
- They can't be used in anything sold or paid for.
- They stay out of this repository because pictures can't easily be removed from its history later.
