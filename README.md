# Resume Builder

Resume Builder is a free app for students and people applying for their first jobs. It asks short questions about education, skills, projects and work, then lays out the answers in a resume. Pick from 50 templates and download a PDF with selectable text. You can also edit many single-page, single-column PDFs made in Word, Google Docs or Overleaf.

Resume Strength explains what you could improve, and a separate job match checks keywords on your device. Some hiring software has trouble with two columns. The app labels those templates.

## Make a portfolio website

Open Portfolio on the home page, or press Make a portfolio when your resume is done. Choose a 3D or classic design and fill it from your resume or a one-page resume PDF. Click any words in the page to change them, add pictures, pick colours, then download the finished website as a zip. Open its index.html in a browser, or publish it anywhere that hosts static files.

The six 3D designs are built into the app and work offline after your first visit. Open a classic design online once to use it offline. The classic designs are adapted from [vCard, Simplefolio and DevPortfolio](public/portfolio/imported/LICENSES.txt). Resume Builder drew the vCard contact icons.

## Edit a portfolio you already have

Open `#/code` (Portfolio, then Edit a portfolio you already have) and choose your project folder or a zip. The app shows every piece of text in your HTML, JavaScript, TypeScript, JSON and Markdown files as a readable page. Type over any words and only those characters change in your files. Words inside pictures or 3D models cannot be edited.

Projects that must run first can be edited on the live page too. This is tested with Vite and React, and should work with other tools that start with `npm run dev` or `npm start`, such as Next.js. Install the project's packages, then run this in the resume builder's folder:

```
npm run studio -- "C:\path\to\your-portfolio"
```

It starts the project's own dev server, so use it only with code you trust. Click any words on the page to change them. Changes are saved in your files straight away, and Undo puts them back.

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
