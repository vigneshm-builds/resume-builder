# Decisions

A free resume builder for students and freshers. It asks simple questions and produces a one-page, ATS-friendly resume.

- **Private and local:** no account, no server, no AI. Resumes are saved in the browser.
- **Audience:** students of all branches. Only skill lists, examples and some section names change by branch.
- **Platform:** one website that installs and works offline (PWA). A Play Store version may come later.
- **Bullets:** students answer small questions, pick one of 2-3 drafts and edit it, or paste their own. The app never invents a number.
- **One page:** adjust spacing first, then font size down to a readable minimum, then suggest what to cut. Never hide content silently.
- **Templates:** at least 50, about 42 one-column and 8 two-column. Two-column ones are labelled as riskier for ATS. Each must differ in layout, font or heading style, not only color. Open-source designs are recreated in our own code and credited. Nothing without a license, and no GPL/AGPL or paid designs.
- **Upload:** standard one-page, single-column PDFs with selectable text. The uploaded design is kept. Our own PDFs carry their data, so they restore exactly.
- **Score:** "Resume Strength" out of 100 with a reason and fix for every lost point, plus a separate job match and a view of the text software reads. No claim of a universal ATS score.

## Look

The owner rejected the first green and gold design and asked for a professional, moving 3D one. Out of nine looks they picked **Steel rings**; `DESIGN.md` describes it.

## Uploaded PDFs

Our own PDFs reopen as a new resume from the data inside them. For any other PDF the page's own drawing commands are changed (`src/pdf`): only the edited words are redrawn, with the letters already in the file, and everything below moves. A word with a letter the file does not have is drawn in the closest spare font. The original file and the edits are saved separately on the device, and every download is made from the original.

Refused with a reason: more than one page, two columns, scans, locked files, vertical fonts, and files that use Type 3 fonts for text. Small Type 3 marks such as bullet dots are kept in the original design.

## Build order

1. Core app: guided questions, the first 6 templates, one-page fitting, PDF download, saving on the device
2. Upload and edit: our own PDFs, then standard Overleaf and Word PDFs
3. Score and job match
4. Templates up to 50, in batches of about 10
5. Public launch, after testing with real students

## How it works

`layout(resume, style)` turns a resume into drawing instructions. The preview (SVG) and the download (PDF) both draw those same instructions, so they always match. A template is only a set of style values in `src/engine/templates.ts`.

## Template batches

- Batch 1 (approved): Overleaf Classic, Clean Modern, Compact, Spacious, Campus Placement, Experience First.
- Batch 2 (approved 27 Dec 2026): Jake's Resume, Sourabh's Resume, McDowell, Awesome Red, Margin Dates, Straight Engineer, Side Titles, Navy Banner, Timeline, Ivy. All one column. The first six were then corrected against measurements of the originals. They are recreated in our own code from MIT or LPPL designs, credited in `credit` in `src/engine/templates.ts` and on the home page.

- Batch 3 (approved 27 Dec 2026), famous open-source designs only, at the user's request: Deedy and Alta Columns (two columns), Harshibar's Resume, Rover, Simple CV, Blue Classic, RenderCV Classic, Harvard Style, Ink, Opal. Fonts, sizes, margins, colours and lines were measured from the original PDFs.
- Batch 4 (approved): Medium Length CV, Basic Resume, Class Blue, Imprecv, Matty's Resume, Orange Bars, Chi CV. The two-column designs are Plush, Dark Header and Macchiato. Sample resumes use the names the owner asked for: Aswin, Vignesh, and plain English names such as Jake Miller and Jane Doe.
- Batch 5 (approved) brings the gallery to 50. The one-column designs are Expressive Resume, Resume NG, Brilliant CV, ModernPro CV (single), Stack Overflow, Even, Markdown CV, Lapis CV Serif, Modern CV Typst, Engineering Classic and LaTeX CV Rows. The three two-column designs are LaTeX CV Two Column, LaTeX CV Sidebar Left and Lime CV.
  - We used the published PDFs, preview images and source styles to measure each design and recreated them with the shared layout engine. All use A4 and selectable text. Rows uses horizontal section titles. The original vertical titles would change the reading order.
  - Modern CV Typst is Paul Tsouchlos’s modern-cv. It is separate from Dark Header in batch 4.
  - Pandoc Resume was excluded from approval and removed because its stylesheet required share-alike licensing. Even is the approved one-column replacement. Rafael Bardini’s MIT licence covers the print stylesheet used to measure its colours, fonts, and section layout. The masthead is shorter to fit a one-page resume. Old saves open in Even.
- Left out on purpose: photos, skill ratings and charts. Contact icons are drawn as shapes, so no stray letters reach hiring software. Fontin and Ubuntu were not used because of their licences.
- Two-column designs carry a label in the app because some hiring software mixes up the order.

## Whole entries in uploaded PDFs

`src/pdf/entries.ts` finds sections and the projects, jobs and degrees inside them. A new or replacing entry copies the rows, letters, bullets and gaps of the fullest entry already in that section. A new section also copies a heading and its line.

## Portfolio websites

- Designs can be made here or copied with credit when their licence allows it. Keep the original copyright, licence and source revision with any copied design, both in the app and in its download. Check the licence of any fonts, pictures, icons or libraries separately.
- The trial includes vCard from [codewithsadee/vcard-personal-portfolio](https://github.com/codewithsadee/vcard-personal-portfolio) at `927f09a6ef894a24cc8aef7a2e51f8e93ac306f7`, Simplefolio from [cobiwave/simplefolio](https://github.com/cobiwave/simplefolio) at `b46fb2c53dc2e23f0236a8c1a378d2f3e7dc2591` and DevPortfolio from [RyanFitzgerald/devportfolio](https://github.com/RyanFitzgerald/devportfolio) at `852d650fb0a8cf0c98f874af5a56a0a9b7d7d4b7`. Their repository licence files are MIT. Each folder in `public/portfolio/imported/` keeps its full notices. The app builds a combined licence page from them.
- Simplefolio's README and licence file both specify MIT for the project. Its package metadata lists ISC. We use the licence file for the copied page and stylesheet.
- The three trial designs keep their upstream markup and styles with model slots in place of the example content. Simplefolio and DevPortfolio use CSS compiled from their upstream styles. No upstream scripts or artwork are shipped. The trial designs load when opened and their downloads use static HTML and CSS without three.js. Each download includes the full notices for its selected design and any bundled libraries or fonts.
- The six 3D designs and their scripts are cached with the app. The three classic designs load on demand and are available offline after opening each one online. The shared licence notices are cached with the app. Classic thumbnails show a made-up portfolio and load when they come into view. Resume Builder drew the vCard contact icons.
- **Real HTML first.** All words are in the page and the 3D sits behind it. Search engines, screen readers, reduced motion and devices without WebGL still get everything.
- **No build step for students.** Every download includes `index.html`, `style.css` and any pictures or fonts it needs. The original 3D designs also include `scene.js` and `three.js`. Plain scripts are used because browsers block modules in files opened from a folder. `three.js` is made from the npm package by `tools/three-global.ts`.
- **Adding a copied design.** Follow [the design guide](adding-a-design.md). The app and tests discover each folder automatically.
- **Any resume PDF can fill a portfolio.** `src/portfolio/fromPage.ts` sorts the printed words using the same reading code as the resume score. It can guess wrong, so the editor asks people to read the page once.
- **Editing code stays in the app.** `src/portfolio/edit.ts` is added to the preview only.
- **Phone number.** It is not copied from the resume, because a website is public. The student can add it.
- **Storage.** Portfolios are in IndexedDB (`portfolios`), because pictures do not fit in localStorage.

## Editing someone's own code
- **Exact places only.** `src/code/scan.ts` finds text with its position in the file. `replace` changes only that range, reads the result again, and refuses it unless exactly that one text changed. It never reformats a file.
- **Their code never runs beside our data.** The preview is a sandboxed frame without `allow-same-origin`, so its scripts cannot reach saved resumes.
- **Files changed elsewhere are safe.** Saving compares the file on disk with the one that was opened and stops if they differ.
- **Not read:** Vue, Svelte, Astro and PHP files. The app lists them by name.
- **The helper is local and closed.** `tools/studio.ts` listens on 127.0.0.1 only. The project's website and the editor are on different ports, so the project's code cannot reach the editor. Changes need a random key that is only in the address opened for the user. It never installs packages.
- **The list follows the page.** The script inside the preview sends the visible words in page order, and `src/code/arrange.ts` matches them to exact places in the code. Words it cannot match stay in "Words not on this page", so nothing is lost. Notes (`.md`) never stand in for page words.
- **New words show at once.** The preview swaps the words in place while typing. A finished build still needs a rebuild before the new words are published.

## New versions of the app
- **A deploy removes the old files.** A tab opened before it can ask for a screen that is gone, which used to leave an empty page. `src/data/fresh.ts` now checks that a newer version is online, saves the work, and reloads the same screen once. It never reloads while something is held or unsaved, and `src/ui/Screen.tsx` shows a way out if it cannot help.
- **Quiet updates.** On the home page and in the rooms a waiting update goes in by itself. In editors people still choose when.
