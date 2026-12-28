# Add a copied portfolio design

1. Check that you can redistribute and adapt the design. Keep the full copyright and licence in `LICENSE.txt`. Include notices for any adapted assets or compiled styles. Use only local fonts already listed in `public/portfolio/fonts/LICENSES.txt`.
2. Create `public/portfolio/imported/<id>/`. Use lowercase letters, numbers and hyphens for the id. Keep it and the colour ids stable once people can save them.
3. Add the five files below. Use an existing folder as your example. Restart Vite after adding or changing design metadata.

| File | What goes in it |
| --- | --- |
| `design.json` | Name, description, author, HTTPS repository URL, revision, colours, fonts and kind |
| `template.html` | Finished HTML with named template fragments and the existing `{{SLOTS}}` |
| `style.css` | Local CSS. Use `var(--key)` and the other named colours for the colour picker. Refer to shared fonts with `../../fonts/<name>.woff2`. |
| `preview.webp` | A 720 × 450 picture of fictional content, under 60 KB |
| `LICENSE.txt` | The full licence and required copyright and attribution notices |

Use `dark`, `light` or `simple` for `kind`. Set `fonts` to the shared font filenames without `.woff2`, or `[]` for system fonts. Each entry in `colours` has an `id`, `name` and `set`. Include `ink`, `card`, `key`, `onkey` and `sky` as six-digit hex colours.

Start with the `page`, `nav`, `link`, `photo`, `project-photo`, `projects`, `section`, `project`, `item` and `point` fragments from an existing design. Keep its editing slots. Remove the original example content, scripts, tracking and remote assets. Check that the design works with no photo and that names and headings fit on phones.

Run `npx vitest run tests/portfolio.test.ts` and `npm run build`. The tests find the new folder automatically. The app lists the design and generates its entry on the licence page. Downloads include the design’s own notice.
