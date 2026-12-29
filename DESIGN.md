# Design: Steel rings

Loose parts brought into balance. Five steel and enamel rings swing free on the home page, and each answer locks one into place around a real one-page resume. Question screens are the quiet side of the same world.

## Colour
| Token | Value | Job |
|---|---|---|
| `--ink` | #1c232c | Text, main buttons, closing band |
| `--graphite` | #3a424d | Button hover, quiet text on grey |
| `--soft` | #505a66 | Help text on white |
| `--edge` / `--line` | #87919d / #c6ccd2 | Input borders / dividers |
| `--steel` / `--ground` / `--tint` | #d9dcdf / #e3e6e8 / #f0f2f4 | Studio ground, preview desk, quiet fills |
| `--orange` | #ff4a1c | Current step, See page, link underlines. Text on it is ink, never white |
| `--orange-deep` | #c23408 | Focus ring, chosen outline, orange text |
| `--glow` / `--mark` | #ffe9e1 / #ffd0bf | Chosen fill / words just written |

Orange always means "now" or "chosen". It is never decoration.

## Type
Onest (Open Font License), one family. Headings 600 with tight tracking (-0.02 to -0.04em), body 400 at 16px, labels 600. Resume pages use the template's own fonts, never Onest.

## Shape and depth
10px corners on every control; the step dots are round. Shadows only under paper: page previews, the bullet line, the answer card.

## Motion
- One authored moment: the rings (`src/ui/rings.ts`). Free, locked, slow drift, and flat to the viewer on scroll. Pointer leans them.
- A pause button stops the drift. It also stops when off screen, in a hidden tab or on weak graphics.
- Questions slide 14px when they change. Hover lifts a template page.
- Reduced motion, no WebGL or a lost graphics context: `public/rings.webp` stands in and no 3D code is downloaded for reduced motion.

## Pictures and where they came from
`public/rings.webp` and `public/rings-flat.webp` are renders of our own scene (`.impeccable/mocks/still.html`) with a page from our own Clean Modern template and a made-up student. `public/icon.svg` is drawn by hand; the PNG icons are made from it.

## Do not
Green and gold (rejected by the owner), toy-like props, dark question screens, orange as decoration, rings anywhere but the opening and the close.

## Rooms
- Templates and portfolio designs are rooms: a rack of small pictures you scroll, and the chosen one standing large beside it. On a small screen the chosen one opens over the rack and Back closes it. Choosing never starts anything by itself; the one dark button does.
- The home page shows a few of each and links to the rooms. It never lists everything.
- The rings are the only 3D scene in the app itself. Elsewhere depth is light CSS: pages on the home shelf stand at an angle and turn to face you, and a page is set down when it changes.
- Side panels hold one kind of choice at a time, in two or three tabs or in parts that open one by one.
- Licences and credits have one page, linked from the footer and the end of each rack. Downloads still carry their licence files.
