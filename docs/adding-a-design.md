# Add a copied portfolio design

1. Check that you can redistribute and adapt the design. Keep the full copyright and licence in `LICENSE.txt`. Include notices for any adapted assets or compiled styles. Check the licence of each font separately.
2. Create `public/portfolio/imported/<id>/`. Use lowercase letters, numbers and hyphens for the id. Keep it and the colour ids stable once people can save them.
3. Add the five files below. Use an existing folder as your example. Restart Vite after adding or changing design metadata.

| File | What goes in it |
| --- | --- |
| `design.json` | Name, description, author, HTTPS repository URL, revision, colours, fonts and kind |
| `template.html` | Finished HTML with named template fragments and the existing `{{SLOTS}}` |
| `style.css` | Local CSS. Use `var(--key)` and the other named colours for the colour picker. Refer to shared fonts with `../../fonts/<name>.woff2` and design fonts with `fonts/<name>.woff2`. |
| `preview.webp` | A 720 × 450 picture of fictional content, under 60 KB |
| `LICENSE.txt` | The full licence and required copyright and attribution notices |

Use `dark`, `light` or `simple` for `kind`. Set `fonts` to the shared font filenames without `.woff2`, or `[]` for system fonts. Each entry in `colours` has an `id`, `name` and `set`. Include `ink`, `card`, `key`, `onkey` and `sky` as six-digit hex colours.

To include a design-specific font, put `fonts/<name>.woff2` and `fonts/<name>.LICENSE.txt` beside each other inside the design folder. The build checks that every font has a licence. Use lowercase letters, numbers and hyphens in the font filename. Keep these names out of the shared `fonts` list in `design.json`. The app loads the files when the design opens and includes them in that design's ZIP.

Start with the `page`, `nav`, `link`, `photo`, `project-photo`, `projects`, `section`, `project`, `item` and `point` fragments from an existing design. Keep its editing slots and `id="main"` on the main element, which the editor needs. Remove the original example content, scripts, tracking and remote assets. Check that the design works with no photo and that names and headings fit on phones.

When the original puts sections in a different order, add an optional `order` to `design.json`. List `projects`, `experience`, `skills`, `education` and `awards` once each. A student’s manually changed order still takes precedence.

Give each design its own page parts, following the original’s markup. Do not reuse another design’s layout with new colours. A design can also define parts for one section, such as `section-experience` or `item-education`. To use two columns, list the side sections in a `side` fragment, such as `skills experience`, and place `{{SIDE_SECTIONS}}` and `{{MAIN_SECTIONS}}` on the page. `{{INITIALS}}` holds the first and last initials.

Run `npx vitest run tests/portfolio.test.ts` and `npm run build`. The tests find the new folder automatically. The app lists the design and generates its entry on the licence page. Downloads include the design’s own notice.
