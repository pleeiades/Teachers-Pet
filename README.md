# Teacher's Pet

A web app that helps primary school teachers make, adapt and track classroom materials. Everything a
teacher makes stays in their own browser. There are no accounts, analytics or servers that hold their work. Teachers can choose to send feedback,
which never includes saved work.

The home page, on-device storage, and encrypted backup and restore are built. So are progress graphs. The
other three tools (ALD boards, maths worksheets and Social Stories) are next.

## Run it

You need Node 22 or later.

```sh
npm install
npm run dev        # work on it
npm run build      # type check and build to dist/
npm run preview    # serve the build with its real security headers
```

## Check it

```sh
npm run lint
npm test           # storage and backup
npm run e2e        # the built app at computer, tablet and phone sizes
```

The browser tests need Chromium once: `npx playwright install chromium`.

## Find your way around

| Folder | What it holds |
| --- | --- |
| `src/app` | Page frame, navigation, messages and updates |
| `src/home` | The home page |
| `src/tools` | One folder for each tool, and the list of tools |
| `src/storage` | The on-device database |
| `src/backup` | Making, checking and restoring backups |
| `src/feedback` | The page for sending an idea or a problem |
| `build` | The service worker that makes the app work offline |
| `deploy` | The AWS setup, and the scripts that publish to it |

[docs/architecture.md](docs/architecture.md) covers the rules that protect teachers' data and how to add a
tool. [docs/backup-format.md](docs/backup-format.md) describes the backup file.
[docs/deployment.md](docs/deployment.md) covers how a change is checked and published.

## Credits

- Pictograms: Sergio Palao for [ARASAAC](https://arasaac.org), property of the Government of Aragón,
  [CC BY-NC-SA](https://creativecommons.org/licenses/by-nc-sa/4.0/).
- Backup word list: adapted from the [EFF short wordlist](https://www.eff.org/dice),
  [CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/).
