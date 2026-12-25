# Teacher's Pet

A web app that helps primary school teachers make, adapt and track classroom materials. Everything a
teacher makes stays in their own browser. There are no accounts, analytics or servers that hold their work.
Teachers can choose to send feedback, which never includes saved work.

The home page, on-device storage, encrypted backup and all five tools are built: the topic builder,
ALD boards, fill-in worksheets, progress graphs and Social Stories.
There’s also a noise meter to show on the whiteboard.

## Run it

You need Node 22.18 or later.

```sh
npm install
npm run library    # copy ARASAAC's pictures, about 220 MB. Stop it any time and run it again to continue
npm run dev        # work on it
npm run build      # type check and build to dist/
npm run preview    # serve the build with its real security headers
```

## Check it

```sh
npm run lint
npm test           # everything that doesn't need a browser
npm run e2e        # the built app at computer, tablet and phone sizes
```

The browser tests need Chromium once: `npx playwright install chromium`.

## Find your way around

| Folder | What it holds |
| --- | --- |
| `src/app` | Page frame, navigation, messages and updates |
| `src/home` | The home page |
| `src/tools` | One folder for each tool, and the list of tools |
| `src/whiteboard` | Screens for the whole class to watch, such as the visual timer and noise meter |
| `src/library` | The picture search and picker, for any tool |
| `src/speech` | Reading words aloud |
| `src/print` | Drawing pages and writing PDFs |
| `src/student` | The full-screen page a student uses |
| `src/storage` | The on-device database |
| `src/backup` | Making, checking and restoring backups |
| `src/feedback` | The page for sending an idea or a problem |
| `src/privacy` | The privacy page, and the contact shown on it |
| `build` | The service worker that makes the app work offline, and the extra files the PDF reader needs |
| `deploy` | The AWS setup, and the scripts that publish to it |

[docs/architecture.md](docs/architecture.md) covers the rules that protect teachers' data and how to add a
tool. [docs/picture-library.md](docs/picture-library.md) covers the pictures.
[docs/backup-format.md](docs/backup-format.md) describes the backup file.
[docs/deployment.md](docs/deployment.md) covers how a change is checked and published.

## Credits

- Pictograms: Sergio Palao for [ARASAAC](https://arasaac.org), property of the Government of Aragón,
  [CC BY-NC-SA](https://creativecommons.org/licenses/by-nc-sa/4.0/).
- Backup word list: adapted from the [EFF short wordlist](https://www.eff.org/dice),
  [CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/).
- Worksheet fonts: [Andika](https://software.sil.org/andika/), © SIL Global,
  [Comic Neue](http://comicneue.com), © The Comic Neue Project Authors, and Arimo, © The Arimo Project Authors,
  all under the [SIL Open Font License 1.1](https://openfontlicense.org).
- PDF reading: [PDF.js](https://mozilla.github.io/pdf.js/), Apache License 2.0.
