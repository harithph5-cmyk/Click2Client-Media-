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

test('an on-site blog canonical that matches no post is dropped', async () => {
  const { validCanonical } = await import('../server/site/render.js');
  const base = 'https://click2clientmedia.com';
  const posts = [{ id: 'real' }];
  assert.equal(await validCanonical(`${base}/blog/missing`, base, posts), '');
  assert.equal(await validCanonical(`${base}/blog/real`, base, posts), `${base}/blog/real`);
  assert.equal(await validCanonical('https://example.com/a', base, posts), 'https://example.com/a');
});

test('duplicate URL forms redirect, and never off-site', async () => {
  const { default: app } = await import('../server/app.js');
  const server = app.listen(0);
  const get = (p) => fetch(`http://127.0.0.1:${server.address().port}${p}`, { redirect: 'manual' });
  try {
    for (const [from, to] of [['/services/', '/services'], ['/GEO-Services', '/geo-services'], ['/about/?a=1', '/about?a=1']]) {
      const r = await get(from);
      assert.deepEqual([r.status, r.headers.get('location')], [301, to]);
    }
    assert.equal((await get('//evil.example/')).headers.get('location'), null);
  } finally { server.close(); }
});

test('every service page shows an illustration that exists', async () => {
  const { existsSync } = await import('node:fs');
  for (const id of Object.keys(LANDING_PAGES)) {
    const src = /src="(\/img\/illustrations\/[^"]+)"/.exec(await renderPage(id, req))?.[1];
    assert.ok(src && existsSync(`public${src}`), `${id}: ${src}`);
  }
});
