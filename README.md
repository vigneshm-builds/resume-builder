# Resume Builder

Resume Builder is a free app for students and people applying for their first jobs. It asks short questions about education, skills, projects and work, then lays out the answers in a resume. Pick from 50 templates and download a PDF with selectable text. You can also edit many single-page, single-column PDFs made in Word, Google Docs or Overleaf.

Resume Strength explains what you could improve, and a separate job match checks keywords on your device. Some hiring software has trouble with two columns. The app labels those templates.

## Make a portfolio website

Open Portfolio on the home page, or press Make a portfolio when your resume is done. Choose a 3D or classic design and fill it from your resume or a one-page resume PDF. Click any words in the page to change them, add pictures, pick colours, then download the finished website as a zip. Open its index.html in a browser, or publish it anywhere that hosts static files.

The six 3D designs are built into the app and work offline after your first visit. Open a classic design online once to use it offline. The classic designs are adapted from [vCard, Simplefolio and DevPortfolio](public/portfolio/imported/LICENSES.txt). Resume Builder drew the vCard contact icons.

## Edit a portfolio you already have

Open `#/code` (Portfolio, then Edit a portfolio you already have) and choose your project folder or a zip. The app shows every piece of text in your HTML, JavaScript, TypeScript, JSON and Markdown files as a readable page. Type over any words and only those characters change in your files. Words inside pictures or 3D models cannot be edited.

The browser editor previews a plain `index.html` from your source files and updates it as you edit. For projects that need a build, it can show a still preview from `out`, `dist` or `build`. Rebuild and reopen the project to update a still preview.

To edit a running site, install the project's packages and run this in the Resume Builder folder:

```
npm run studio -- "C:\path\to\your-portfolio"
```

Studio runs the project's own dev or start script, even if it finds an older build. Only run it with code you trust. Changes are saved to your source files straight away. A dev server with live updates shows the new words as you edit. If the script serves a production build, rebuild to see the edits.

For a plain site with no start script, Studio serves the current files. When a project needs to run first and has no start script or is missing its packages, Studio uses an available finished build as a still preview and tells you why.

## Your work stays on your device

There is no account or upload server. Your answers, PDFs and pasted job descriptions stay in your browser. The app works offline once the browser has finished saving its files on the first visit. Keep a downloaded PDF in case you clear browser data or browser storage is full or blocked.

## Run it locally

Install Node.js 22.12 or later and use npm from the project folder.

```sh
npm ci
npm run dev
```

Open the local address printed in the terminal. Run the tests and make a production build with these commands.

```sh
npm test
npm run build
```

The production files are in `dist/`. Use `npm run preview` to try the production build locally, including installing and using the app offline.

## Credits

- The app recreates open-source template designs, with the original authors and licences listed next to their templates on the home page and in [the template list](src/engine/templates.ts). [Design decisions](docs/decisions.md) describe the template batches.
- Font credits and licence texts are in [public/fonts/LICENSES.txt](public/fonts/LICENSES.txt). Onest is used for the app interface.
- Portfolio scenes use [three.js](https://threejs.org) under the MIT License. Their fonts are credited in [public/portfolio/fonts/LICENSES.txt](public/portfolio/fonts/LICENSES.txt).
- Contact icons use [Font Awesome Free](https://fontawesome.com/license/free) under CC BY 4.0.
