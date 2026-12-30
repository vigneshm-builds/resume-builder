# Resume Builder review

All work is local to the designs worktree on `feat/resume-to-website`, based on `716e156`. No deployment, push or commit. The production address in the share tags was checked against the verified domain for the existing Vercel project.

## A · Data used

| First view | Phone before | Phone after | Laptop before | Laptop after |
| --- | ---: | ---: | ---: | ---: |
| Home, excluding the animated rings | 771 KB | 201 KB | 3,502 KB | 305 KB |
| Templates | 2,796 KB | 289 KB | 2,796 KB | 883 KB |
| Portfolios | 343 KB | 345 KB | 600 KB | 602 KB |
| Initial offline files, same build on both devices | 6.13 MB | 2.18 MB | 6.13 MB | 2.18 MB |

Measured locally with fresh Chrome browser contexts against the saved baseline production build and the new build. Phone is 390 × 664, laptop is 1366 × 625. Sizes are decimal. The server used gzip for text files, with WOFF2, WebP and PNG served as stored. The first three rows count response bodies with the background offline installation separated out. Home excludes the 3D script, and includes pictures requested near the visible screen. The script adds about 139 KB compressed and the five demo frames together add about 185 KB over the animation. The browser can also show a 115 KB still picture. Hosting compression, graphics support and browser caching affect the totals.

The cache row is the compressed equivalent of the files in the initial offline cache after the first phone visit with reduced motion. It is not the space shown by the browser on disk. The baseline produced 130 distinct cache keys here, compared with 133 entries in the supplied measurement. The new base set has 20 files, including the default PDF writer, its font reader and six Classic and fallback fonts. Their decoded total is 3.16 MB. Other resources are kept as visited. Saving everything explicitly covers 303 files, 12.2 MB before transfer compression. The full copy is optional.

- The demo and shelf formerly laid out samples in the browser. The build now draws 50 WebP thumbnails and five demo frames with the resume engine. The tests regenerate each picture and check the built bytes after a build.
- Resume fonts were requested by both JavaScript and CSS. The preview now uses the same downloaded bytes as measurement and PDF export. The original stylesheet remains a fallback. Direct visits to Modern, Classic, Sidebar Resume and Home showed no repeated font downloads. The animation ran through its final frame without the page importing fontkit.
- The new-resume default remains Overleaf Classic. The gallery starts with Clean Modern because its font set is smaller. The large preview uses the most recent resume with a name, project or work entry, otherwise a sample. Starting a new resume leaves the saved one untouched.
- The initial offline reload missed addresses with a resume route. The worker now looks up the app document separately from the part after the hash. Three offline save, reload and PDF exports passed. Three offline exports of an opened vCard portfolio passed. After Save everything, previously unopened tools and designs also opened offline.
- Three two-tab upgrades from the baseline preserved typed text and the saved resume using Save and update. These were local version swaps. The old tab can still request files held by its earlier worker.

## B · Backups

Save a backup and Open a backup are under Your work. Open is also available on an empty device. The file contains personal data and is not encrypted. Nothing is uploaded. The Share button appears when the device reports file sharing support, with a download available too.

The reader checks the file marker, size, checksum, field types, supported designs and templates, PDF content and decodability of pictures before showing the review. The limit is 50 MB including encoded pictures and PDFs. Review shows names and counts. Unchanged items are skipped, and conflicting versions are inserted with fresh identifiers. A copied portfolio is linked to its copied resume. Repeating a conflict import recognises the earlier copy. Inserts use new keys and undo earlier inserts on a reported storage failure.

Three fresh-profile restorations retained the resume, an edited PDF and a portfolio picture after reload. Also checked wrong files, damaged and oversized inputs, cancellation before insertion, unchanged items and conflicts. Native phone share sheets and interruption during a storage failure were not exercised.

## C · Publishing help

Download website opens one guide at a time. The panel shows which contact links the site contains, warns about public visibility, and explains phone file selection. It accepts an HTTPS address. It asks which resume to change and requires an explicit add or replace click. Uploaded PDFs are not changed. Both main sizes passed three confirmed address saves and reloads. The app did not upload a site or make an account.

Checked against [Netlify’s manual deployment instructions](https://docs.netlify.com/deploy/create-deploys/), [GitHub file uploads](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository) and [GitHub Pages publishing settings](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). Phone browsers differ in folder support. The panel gives a computer fallback.

## D · Fictional students and uploads

All 50 templates ran with each of three profiles. The first-year profile has no projects. The long-contact profile includes initials, accents, an extended email address and long links. The full profile has three internships, six projects, twenty skills and six certificates. The checks cover page bounds, overlapping text runs, minimum sizes, PDF text extraction, order within projects and jobs, and advice for overflow. A resume that exceeds a readable page still shows the warning and can be downloaded on multiple pages. This preserves the words. The checks do not guarantee how every hiring system interprets columns.

The 27 existing designs ran with all three students at six sizes, 486 exported-page checks. The new design added 18. No sideways scrolling was detected. Intentionally hidden skip links and screen reader text were the only local width flags. No external website requests were observed.

Two pages, an image-only page, a locked file, damaged data, a non-PDF and a file over 10 MB were refused. Both existing one-page Word fixtures opened at all six sizes. A damaged file could pass the PDF header check before failing later. Reading its page count early now distinguishes it from a wrong file. The size message now suggests making a smaller copy. No new Google Docs export was made. The generated inputs used fictional data.

## E · Sharing and access

[Sharing picture](../public/share.png) is 1200 × 630, rendered from the app's rings and the fictional Aswin Raj page. The app has a canonical address and social preview tags. Downloads use the student's details for their title, description and initial icon. A blank student gets a neutral fallback. No tracking was added.

A short opacity animation could still appear for reduced motion. Turning it off removed the contrast flags. Zoom exposed horizontal overflow in gallery navigation and portfolio controls. These now wrap. Keyboard-only runs reached PDF and portfolio downloads, publishing help and explicit address confirmation at both main sizes. Checked selected accessible-name and contrast rules with axe-core, plus 200% CSS page zoom, reduced motion and a simulated data-saving connection. No actual screen reader, phone hardware, browser toolbar zoom or live WhatsApp and LinkedIn previews were tested.

## F · Sidebar Resume

One light design was added, bringing the total to 28. [Start Bootstrap Resume](https://github.com/StartBootstrap/startbootstrap-resume/tree/c6fbe5ef431642984d0f17960194632f20cf67bc) is [MIT licensed](https://github.com/StartBootstrap/startbootstrap-resume/blob/c6fbe5ef431642984d0f17960194632f20cf67bc/LICENSE). Its fixed desktop contents column becomes a menu on phones. The experience-first order works for teaching, law, commerce and engineering. The adaptation uses a darker clay colour for contrast, an initials fallback and locally drawn icons. No upstream portrait, scripts, Bootstrap bundle or icon library goes into the app design or download.

Saira Extra Condensed and Mulish are local Fontsource files with SIL Open Font License 1.1 notices. The downloaded ZIP includes all three font files and notices and the design licence. The 720 × 450 thumbnail is about 15 KB. Three offline download and reload checks passed with edited text.

Left is the upstream example and right is the exported design. The reference uses the original markup and stylesheet with local Saira Extra Condensed and Mulish in place of remote font delivery. The reference alone shows the upstream portrait and [Font Awesome Free 6.3 icons by Fonticons](https://fontawesome.com/license/free) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

![Sidebar Resume phone comparison](sidebar-resume-390.png)

![Sidebar Resume desktop comparison](sidebar-resume-1366.png)

[Ordered List Minimal](https://github.com/orderedlist/minimal#license) was excluded for its share-alike terms. The Jon Barron source did not provide a permissive licence I could verify. I did not add another similar academic sidebar, the excluded sources, or variants distinguished mainly by colours. Reactfolio’s design files were left alone.

## Page height in pixels

Identical test setup for the before and after builds, with reduced motion. Saved Home contains one resume, one PDF and one portfolio. Portfolios here includes that saved portfolio. Its empty-room phone height is 1,343 px. The PDF editor uses a short generated page, and the website editor uses the expanded vCard details view. The latter is taller than the supplied 1.5-screen reference in both builds.

| Screen | Phone before | Phone after | Laptop before | Laptop after |
| --- | ---: | ---: | ---: | ---: |
| Home | 2,616 | 2,610 | 2,351 | 2,284 |
| Home with work | 2,814 | 2,798 | 2,516 | 2,454 |
| Templates | 1,623 | 1,623 | 625 | 625 |
| Portfolios with work | 1,472 | 1,472 | 625 | 625 |
| Edit a website | 1,215 | 1,215 | 625 | 625 |
| Edit a PDF | 911 | 911 | 625 | 625 |

## Checks and changed files

TypeScript, production build and all 1,097 tests in 17 files passed. No tests skipped. The two main sizes passed all 36 screenshot comparisons in `tools/check-rooms.cjs`. Chrome, Firefox and WebKit ran the main resume and portfolio paths at 390 × 664, 1366 × 625, 320 × 568, 360 × 640, 664 × 320 and 1920 × 950. Offline installation and the two-tab upgrade checks were done in Chrome. Specialised checks used the sizes listed in their sections. Browser checks used local generated work and separate profiles.

To repeat the automated checks, run `npm run build` before `npm test` so the preview tests also compare the actual generated WebP files. The room and share-card scripts use an external Playwright installation. Local QA scratch files are ignored under `.cache/qa`.

- Build and sharing — `index.html`, `package.json`, `package-lock.json`, `vite.config.ts`, `public/share.png`, `tools/{check-rooms.cjs,offline.ts,previews.ts,scenes.ts,share-card.cjs}`.
- Offline and core — `src/{main.tsx,sw.js}`, `src/engine/fonts.ts`, `src/data/{backup,files,store}.ts`, `src/pdf/read.ts`.
- Screens — `src/ui/{Backup,Editor,Hero,Home,Offline,PagePreview,TemplateRoom,UpdateNotice,Upload,steps}.tsx` and `src/ui/styles.css`.
- Portfolios — `src/portfolio/{PortfolioEditor,Publish}.tsx`, `src/portfolio/{edit,imported,page,render,site,store}.ts`, `src/portfolio/portfolio.css` and all eleven files in `public/portfolio/imported/folio-resume/`.
- Tests — `tests/{backup,pdf-messages,previews,publish,student-cases,web-fonts}.test.ts` and `tests/student-cases.ts`.
- Review — this report and the two comparison pictures in `docs/`.
