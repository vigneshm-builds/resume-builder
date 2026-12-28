import { strToU8, zipSync, type Zippable } from 'fflate';
import { designById } from './designs';
import type { Portfolio } from './model';
import { renderSite } from './render';

const slug = (s: string) => s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const bytes = (data: string) => Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), c => c.charCodeAt(0));
const kind = (data: string) => ({ jpeg: 'jpg', png: 'png' } as Record<string, string>)[/^data:image\/(\w+)/.exec(data)?.[1] ?? ''] ?? 'webp';

const README = (name: string) => `${name}

This folder is a complete website. It is yours to keep, change and publish.

SEE IT
Open index.html in a browser.

PUT IT ONLINE FOR FREE
Unzip the folder first. Then use any one of these.
- Netlify Drop: open https://app.netlify.com/drop and drag the folder onto the page.
- Cloudflare Pages: open https://pages.cloudflare.com and choose to upload files.
- GitHub Pages: put the files in a repository, then turn on Pages in its settings.

CHANGE IT
- index.html has all the words.
- style.css has the colours and layout. The colours are also on the second line of index.html.
- scene.js draws the 3D world. It is plain JavaScript with no build step.
- images has your pictures. To swap one, keep its file name and delete its line in pictures.js.

CREDITS
three.js draws the 3D. It is made by the three.js authors under the MIT License.
The fonts are under the SIL Open Font License. See fonts/LICENSES.txt.
`;

/** Every file of the finished website. `load` reads a design file, so this also works in tests. */
export async function buildSite(p: Portfolio, load: (path: string) => Promise<Uint8Array>): Promise<Record<string, Uint8Array>> {
  const design = designById(p.design), text = async (path: string) => new TextDecoder().decode(await load(path)), files: Record<string, Uint8Array> = {}, names = new Map<string, string>(), inScene: Record<string, string> = {};
  const picture = (id: string, data: string) => {
    const known = names.get(id);
    if (known) return known;
    const title = id === 'photo' ? 'photo' : slug(p.projects.find(i => i.id === id)?.title ?? '') || 'project';
    let name = `images/${title}.${kind(data)}`;
    for (let n = 2; name in files; n++) name = `images/${title}-${n}.${kind(data)}`;
    files[name] = bytes(data); names.set(id, name);
    if (id !== 'photo') inScene[name] = data;
    return name;
  };
  const fontNames = ['figtree', ...design.fonts];
  files['index.html'] = strToU8(renderSite(p, { root: '', picture }));
  const [base, css, kit, scene, three, licences, ...fonts] = await Promise.all([
    text('base.css'), text(`designs/${design.id}.css`), text('kit.js'), text(`scenes/${design.id}.js`), load('three.js'), load('fonts/LICENSES.txt'), ...fontNames.map(f => load(`fonts/${f}.woff2`)),
  ]);
  files['style.css'] = strToU8(`${base}\n${css}`.replaceAll('../fonts/', 'fonts/'));
  files['scene.js'] = strToU8(`${kit}\n${scene}`);
  files['pictures.js'] = strToU8(`// The pictures inside the 3D world. Browsers block picture files there when a page is opened from a folder.\nwindow.PICTURES = ${JSON.stringify(inScene, null, 1)};\n`);
  files['three.js'] = three; files['fonts/LICENSES.txt'] = licences;
  fontNames.forEach((f, i) => { files[`fonts/${f}.woff2`] = fonts[i]; });
  files['README.txt'] = strToU8(README(p.name ? `Portfolio of ${p.name}` : 'My portfolio').replace(/\n/g, '\r\n'));
  return files;
}

export function zipSite(p: Portfolio, files: Record<string, Uint8Array>): { name: string; bytes: Uint8Array<ArrayBuffer> } {
  const folder = `${slug(p.name) || 'my'}-portfolio`, inside: Zippable = {};
  // Pictures and fonts are already compressed
  for (const [path, data] of Object.entries(files)) inside[`${folder}/${path}`] = [data, { level: /\.(webp|jpg|png|woff2)$/.test(path) ? 0 : 6 }];
  return { name: `${folder}.zip`, bytes: zipSync(inside) as Uint8Array<ArrayBuffer> };
}
