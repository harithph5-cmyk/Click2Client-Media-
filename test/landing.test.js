// Landing pages render fully, with a search-safe title and a FAQ schema that matches the page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderPage, sitemap, PAGES } from '../server/site/render.js';
import { LANDING_PAGES } from '../server/site/landing.js';

const req = { protocol: 'https', get: () => 'click2clientmedia.com' };

for (const [id, p] of Object.entries(LANDING_PAGES)) {
  test(`landing page ${p.path}`, async () => {
    assert.ok(p.title.length <= 60 && p.description.length <= 160, 'title/description length');
    const html = await renderPage(id, req);
    assert.equal(html.match(/<h1/g).length, 1);
    assert.ok(!/{{/.test(html), 'no unfilled tokens');
    const graph = JSON.parse(html.split('<script type="application/ld+json">')[1].split('</script>')[0])['@graph'];
    const faq = graph.find((g) => g['@type'] === 'FAQPage');
    assert.equal((html.match(/<details><summary>/g) || []).length, faq.mainEntity.length);
    assert.ok((await sitemap(req)).includes(`${p.path}</loc>`) && PAGES[id]);
  });
}
