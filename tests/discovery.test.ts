import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (name: string) => readFileSync(name, 'utf8');
it('advertises only the canonical app and keeps a route home from a missing page', () => {
  const html = read('index.html');
  const app = JSON.parse(html.split('application/ld+json">')[1].split('</script>')[0]);
  expect(app).toMatchObject({'@type':'WebApplication',isAccessibleForFree:true,offers:{price:'0'}});
  expect(html).toContain('rel="canonical" href="' + app.url + '"');
  expect(read('public/robots.txt')).toContain(app.url + 'sitemap.xml');
  expect(read('public/sitemap.xml')).toContain('<loc>' + app.url + '</loc>');
  expect(read('public/404.html')).toContain('href="/"');
});
it('includes the same heading and introduction before the app runs', () => {
  const intro = read('index.html').split('<main class="hero wrap">')[1].split('</main>')[0];
  for (const line of intro.trim().split('\n')) expect(read('src/ui/Home.tsx')).toContain(line.trim());
});
