import { expect, it } from 'vitest';
import { contactDetails, websiteAddress } from '../src/portfolio/Publish';
import { newPortfolio } from '../src/portfolio/model';

it('accepts a published address and rejects scripts, credentials and partial addresses', () => {
  expect(websiteAddress(' https://example.org/my-site/ ')).toBe('https://example.org/my-site/');
  for (const value of ['javascript:alert(1)', 'file:///index.html', 'https://bad@example.org', 'example.org']) expect(websiteAddress(value)).toBe('');
});
it('lists only contact links included in the website', () => {
  const p = newPortfolio();
  expect(contactDetails(p)).toBe('');
  expect(contactDetails({ ...p, email: 'invalid', phone: '000', github: 'github.com/example' })).toBe('000 · github.com/example');
});
