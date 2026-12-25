# Architecture

Teacher's Pet is a static site. The server hands out the app's files and never receives saved work.
The only thing it accepts is a feedback message a teacher types and sends.

## Rules that protect teachers' data

1. **Saved work never leaves the device**, except in a backup, PDF or print the teacher makes. The lint
   rules ban `fetch` and similar calls in `src`, and the Content Security Policy blocks other sites.
   Two files are exceptions, and there should be no more:
   - `src/feedback/send.ts` sends only what's typed on the feedback page. See [feedback.md](feedback.md).
   - `src/library/download.ts` copies a public picture or recorded word from the app's own address. It sends only
     the picture's number or the recording's code.
2. **Anything typed can contain a child's name.** Don't send it to a service or put it in a page address.
   Feedback is handled as if it does.
3. **Files from outside are hostile until checked.** This covers backups, images and worksheets.
4. **Few dependencies.** Any package can read all saved work once it's in the app. Versions are locked
   and install scripts are off. Prefer a short piece of our own code to a package.
5. **Keep the policy strict.** No inline scripts, `eval` or `unsafe-*`. React's `style` prop is fine.
6. **Never record what a child does.** Student pages don't save, count or send taps.
7. **Only use recordings or voices stored on the device.** Other voices send the words to a company. `src/speech`
   checks this. Recordings are made ahead of time from public words, never from anything a teacher typed.
8. **The microphone only measures loudness.** `src/whiteboard/noise/microphone.ts` is the one file that may open
   it, and only a number leaves that file. Never record, save, send or transcribe sound. The lint rules ban the
   browser tools that do.
9. **Tests use made-up work.** Never commit real names or a real backup.

**The privacy page makes promises about all of this.** When a change affects what's kept, sent or heard, update
`src/privacy/PrivacyPage.tsx` and the notice on the feedback page in the same pull request.

`security-headers.ts` is the one source for the headers. The local preview serves them. So does AWS, through
`deploy/site.yaml`, which has to be updated by hand. See [deployment.md](deployment.md).

## Storage

The database is IndexedDB, through Dexie, in `src/storage/db.ts`.

| Table | Holds |
| --- | --- |
| `items` | Every piece of work, whichever tool made it |
| `students` | Names, kept apart from work, which only links to them |
| `assets` | Pictures and sounds, stored once and named by their SHA-256 |
| `settings` | Last backup time, and the backup key in a form that can't be read out |

- Use the functions in `items.ts` and `assets.ts`, not the tables. They keep edits safe across tabs and
  track which pictures are in use.
- `changeItem` passes in the latest saved copy. Change that copy, not one held on screen.
- Never edit a released database version. Add a new one.

**Student records are SENSITIVE** under Queensland's information classification framework. That means the
`students` table, every progress graph and Social Story, any worksheet with answers on it, and anything linked
to a student. `src/storage/sensitivity.ts` decides, and any future sync must refuse them. They also stay off
the home page and out of tab titles, because a class can see the screen and browser history can sync.

A student's name is deleted with the last piece of work linked to them. Undo brings back both.

Saved work isn't encrypted on the device. Anyone using the same browser profile can open it.

## Add a tool

Each tool has a folder in `src/tools` with a `model.ts` that defines and checks what it saves. To finish one:

1. Adjust its `model.ts` if needed. `assetIds` must list every picture and sound, or clean-up will delete them.
2. Write an `Editor` component. It gets the saved `item` and calls `changeItem` as the teacher works.
3. Add `Editor` and `create` to the tool's entry in `src/tools/registry.ts`.

A tool that needs its own list or extra screens can also set `Page` and `screens`. Progress graphs does both.

The home page, list, rename, copy, delete, undo and backup then work without more code.

If students use the work on a device, add a `StudentView` too, and put `OpenStudentView` in the editor. The
view fills the screen at the work's address plus `/tap`, and leaving it takes a press-and-hold.

These are ready for any tool to use:

| Need | Use |
| --- | --- |
| Find a picture, or take the teacher's own | `PicturePicker` in `src/library` |
| Offer the words in a sentence to search for | Pass `writing` to `PicturePicker` |
| Search from code, such as from a word list | `loadLibrary` and `searchPictures`, then `savePicture` |
| Read words aloud | `useVoice` and `speak` in `src/speech/voice.ts` |
| Play a recorded word | `findRecording`, `saveRecording`, then `useRecordings` and `speak` |
| Draw A4 pages in millimetres and make a PDF | `startPage`, `fitText` and `pagesToPdf` in `src/print/draw.ts` |
| Offer a few options in a row | `Choice` in `src/app` |
| Save a text box as it's typed | `useDraft` in `src/app` |

Once the app is released, a model change must also raise `SCHEMA` in `src/backup/contents.ts` and convert
older backups.

An editor can fill the screen: give its outer element the `full-screen` class, and the frame around it hides.

## Add a whiteboard screen

A whiteboard screen is something the whole class watches, and it makes no saved work. Each has a folder in
`src/whiteboard` and an entry in `src/whiteboard/screens.ts`, which gives it an address and a place on the home
page. Wrap it in `WhiteboardFrame`, and call `useStayAwake` while it's running.

A stylesheet a screen imports loads before `index.css`, so don't use `@layer` in it. That changes the order of
the app's own layers and strips the styles from its buttons.

## Visual timer

- **It counts to a fixed end time**, so it stays right when the browser slows a hidden page down. The chimes are
  booked on the audio clock for the same reason.
- **It keeps going when the teacher opens another tool.** The tab keeps a copy in `sessionStorage` in case it
  reloads, including what the class is doing now and next. Closing the tab forgets it. Only the choices, such as
  the length and picture, are saved for next time.
- **The ending is deliberately calm**, for students who find stopping hard: a colour change and one soft note when
  it's nearly over, then a tick, three soft notes and what's next. Nothing flashes or repeats.
- **Pictures are listed in `looks.ts`.** A fun one must still show at a glance how much time is left, and move only
  as time passes, so it isn't a distraction. The echidna and the sunset have their own endings: asleep, and night.

## Noise meter

- **Sound is read into one short buffer, turned into a loudness number, and overwritten.** Each new reading
  replaces the last. Only the teacher's two settings are saved.
- **The microphone is let go** when the teacher stops, leaves or hides the page. Coming back starts it again.
- **It hears the room, not a child**, and can't tell who is talking. Don't add scores or a history of noise.
- **Loud is dull on purpose.** The platypus leaves and nothing flashes or sounds, so there's no reward for
  shouting, and no fright for a student who finds noise hard. Lilies already open stay open.
- The bar isn't in decibels, because browsers can't calibrate a microphone. It can't be used for hearing safety.
- The site's headers allow the microphone for our own pages only (`microphone=(self)`).

## ALD boards

- **Recorded words are saved with the board** while the teacher edits it, so nothing is fetched when a student
  taps and the web host never sees a tap. Other words use the device's voice.
- **The picture decides how a word like "tear" is said**, using `src/speech/twoWays.ts`. The teacher can change it.

## Topic builder

- One word list makes a board, flash cards, a word wall and worksheets. `sheets.ts` decides what goes on each
  page and `draw.ts` draws it, for the preview and the PDF alike.
- **The board is a real ALD board**, made once. New words can be added to it later, but nothing already on it
  moves or changes. The topic links to it with its own ID as well, so a copied topic starts without a board.
- **Pictures are only suggested for an exact name**, and the teacher is asked to check them. A right name can
  still be the wrong meaning: "season" shows someone adding salt.
- **Nothing printed says how much support a worksheet gives.** A shape in the corner tells the teacher which
  is which. The four levels are a proposal that teachers haven't checked yet.
- Words are mixed up the same way every time, so a reprint matches the first print.

## Social Stories

- **No picture is looked up until the teacher presses a word.** The web host can see which picture numbers load,
  so searching a whole sentence by itself would hint at what a student's story says.
- **Reading aloud follows rule 7.** Turning the page or closing the story stops it, and nothing is recorded.

## Fill-in worksheets

- **The teacher's file is never stored.** Each page of a PDF or photo is redrawn as a flat JPEG, which drops
  links, scripts, form fields and hidden text.
- **pdf.js runs without WebAssembly**, because that would need a weaker Content Security Policy.
  `build/pdf-reader-files.ts` ships its typefaces and slower JavaScript decoders. `deploy/check-site.ts`
  fails if hosting doesn't serve `.mjs` files as JavaScript.
- **Each worksheet has a look**: its keypads, words, pictures, font and colour. Worksheets made before there was a choice are
  saved without one, and `FIRST_LOOK` stands in for it. To add a keypad, start with `KEYPADS` in `model.ts`.
- **A size is the height of a digit in every font.** `Glyph.tsx` draws for the screen and print, and `drawMark` in
  `look.ts` for the PDF. Change them together.
- **Pictures are ALD symbols from the library or a saved board, or the teacher's own.** Each is drawn 2.5 times as
  high as a digit. Any printed page or PDF page with a library picture carries ARASAAC's credit.
- **Answers are a student record**, because letters can spell a name. A worksheet leaves the home page once it has
  any, and its title never goes in the browser tab.
- **Undo lasts until the worksheet is closed.** Only where symbols ended up is saved, never when a
  student placed them.
- **PDFs leave out the title** except as the file's name, because it can contain a student's name.

## Progress graphs

- A group is a name shared by graphs, not a record of its own. Graphs with the same group and skill are
  scored together on one page, and each score saves as it's typed.
- The tool is for any reading measure. It doesn't use the DIBELS name, test pages or benchmark scores, which
  need the owner's written permission.
- `Graph.tsx` draws both the screen and the PDF, so it uses plain attributes and not the app's styles.

## Look and wording

- Colours and typefaces are at the top of `src/index.css`. Each tool has one colour, used on its tray and tab.
- The handwriting typeface is only for tray labels, tracing, and stories or topics when the teacher chooses it.
- Atkinson Hyperlegible's zero has a slash. Use another typeface for numbers students read.
- Anything to tap is at least 44 pixels high.
- Write for a busy teacher: plain words, and what to do next when something fails.
