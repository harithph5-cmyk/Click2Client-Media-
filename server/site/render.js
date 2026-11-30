// Server-side page rendering for the public site. Pages are plain HTML files
// in /views with {{tokens}} and <!--#include name--> partials, so every piece
// of SEO-critical content and contact detail is in the HTML search engines
// receive — nothing important depends on JavaScript.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import * as store from '../store/db.js';
import { TIERS } from '../commerce/plans.js';
import { blogListVars, postVars, publishedPosts } from '../blog.js';
import { productsVars, coursesVars, homeContentVars } from '../content.js';
import { faqHtml, faqSchema, hasFaq } from './faq.js';
import { hubVars, toolVars, TOOLS } from '../tools.js';
import { getEdits, applyEdits } from '../pages.js';
import { TOOL_CONTENT } from './tools-content.js';
import { LANDING_PAGES } from './landing.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const VIEWS = path.join(here, '..', '..', 'views');
const cache = new Map();

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function read(name) {
  if (config.isProduction && cache.has(name)) return cache.get(name);
  const html = fs.readFileSync(path.join(VIEWS, name + '.html'), 'utf8');
  cache.set(name, html);
  return html;
}

export async function siteSettings() {
  // Marketing pages must render even if the database is briefly unreachable:
  // fall back to the default contact details instead of failing the page.
  try {
    return { ...config.siteDefaults, ...(await store.getSetting('site', {})) };
  } catch (err) {
    console.error('[settings] using defaults —', err.message);
    return { ...config.siteDefaults };
  }
}

export const siteUrl = (req) => config.publicUrl || `${req.protocol}://${req.get('host')}`;

export const PAGES = {
  ...LANDING_PAGES,
  home: { path: '/', file: 'home', title: 'SEO Agency in Madurai | AEO, GEO & Digital Growth', description: 'Click2Client Media is a digital growth agency in Madurai offering SEO, Local SEO, AEO, GEO, website development and digital marketing.', priority: '1.0' },
  audit: { path: '/seo-audit', file: 'seo-audit', title: 'Free SEO Audit Tool & Website SEO Analysis | Click2Client', description: "Analyze your website with Click2Client Media's SEO audit tool. Find technical, on-page and performance issues with 10, 25 and 50-page SEO audits.", priority: '0.9', crumb: 'SEO Audit' },
  seoTools: { path: '/seo-tools', file: 'seo-tools', nav: 'audit', title: '15 Free SEO Tools: Checker, Meta & Schema | Click2Client', description: 'Free SEO tools to check your website: SEO checker, meta tags, headings, image ALT, canonical, robots.txt, sitemap, schema and Open Graph.', priority: '0.9', crumb: 'SEO Tools' },
  courses: { path: '/courses', file: 'courses', title: 'SEO & Digital Marketing Courses Online | Click2Client', description: 'Online SEO and digital marketing courses with AI, GEO and AEO training, plus an AI and business automation course. Live online options and practical projects.', priority: '0.8', crumb: 'Courses' },
  about: { path: '/about', file: 'about', title: 'About Click2Client Media | Digital Marketing, Madurai', description: 'Click2Client Media is a Madurai-based digital growth company for SEO, performance marketing, websites and web applications, founded by Hari.', priority: '0.6', crumb: 'About' },
  blog: { path: '/blog', file: 'blog', title: 'SEO & Digital Marketing Blog | Click2Client Media', description: 'Practical guides on SEO, Google and Meta Ads, websites and lead generation from Click2Client Media, a digital marketing agency in Madurai.', priority: '0.8', crumb: 'Blog' },
  services: { path: '/services', file: 'services', title: 'SEO, Digital Marketing & Web Services | Click2Client', description: 'SEO services, Google Ads and Meta Ads management, WordPress and custom website development, web apps and UI/UX design for businesses in India and abroad.', priority: '0.9', crumb: 'Services' },
  enquire: { path: '/enquire', file: 'enquire', title: 'Book a Consultation | Click2Client Media', description: 'Tell us about your business and goals. Click2Client Media will get back to you about SEO, digital marketing or website development.', priority: '0.7', crumb: 'Enquire Now' },
  privacy: { path: '/privacy-policy', file: 'privacy', title: 'Privacy Policy | Click2Client Media', description: 'How Click2Client Media collects, uses and protects your personal information, and the choices and rights you have over your data.', priority: '0.2', crumb: 'Privacy Policy' },
  terms: { path: '/terms', file: 'terms', title: 'Terms & Conditions | Click2Client Media', description: 'Terms for using the Click2Client Media website and SEO audit services.', priority: '0.2', crumb: 'Terms & Conditions' },
  cookies: { path: '/cookie-policy', file: 'cookies', title: 'Cookie Policy | Click2Client Media', description: 'How the Click2Client Media website uses cookies, which cookies are strictly necessary, and how you can control or block cookies in your browser.', priority: '0.2', crumb: 'Cookie Policy' },
};

function schemaFor(id, s, base, p = PAGES[id]) {
  const org = {
    '@type': ['Organization', 'ProfessionalService'],
    '@id': `${base}/#organization`,
    name: s.companyName,
    url: `${base}/`,
    logo: `${base}/img/click2client-media-logo.webp`,
    image: `${base}/img/click2client-media-logo.webp`,
    slogan: 'Your Digital Growth Partner',
    description: 'Digital marketing, SEO and website development company helping businesses across India and international markets.',
    telephone: s.phone,
    email: s.email,
    address: { '@type': 'PostalAddress', addressLocality: s.city, addressRegion: s.region, addressCountry: 'IN' },
    areaServed: [{ '@type': 'Country', name: 'India' }, 'Worldwide'],
    sameAs: [s.instagram, s.facebook].filter(Boolean),
    knowsAbout: ['Search Engine Optimization', 'Local SEO', 'Answer Engine Optimization', 'Generative Engine Optimization', 'Digital Marketing', 'Website Development', 'Performance Marketing', 'UI/UX Design', 'Web Applications'],
    founder: { '@type': 'Person', '@id': `${base}/#founder`, url: `${base}/about`, name: 'Hari', jobTitle: 'Founder', image: `${base}/img/founder-hari.webp` },
  };
  const graph = [org, { '@type': 'WebSite', '@id': `${base}/#website`, url: `${base}/`, name: s.companyName, publisher: { '@id': `${base}/#organization` } }];
  graph.push({ '@type': 'WebPage', '@id': `${base}${p.path}#webpage`, url: `${base}${p.path}`, name: p.title, description: p.description, isPartOf: { '@id': `${base}/#website` }, about: { '@id': `${base}/#organization` } });
  if (p.post) {
    graph.push({ '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: `${base}/` }, { '@type': 'ListItem', position: 2, name: 'Blog', item: `${base}/blog` }, { '@type': 'ListItem', position: 3, name: p.post.title, item: `${base}${p.path}` }] });
    graph.push({ '@type': 'BlogPosting', headline: p.post.title, description: p.description, datePublished: p.post.date, dateModified: p.post.updated || p.post.date, author: { '@type': 'Person', name: p.post.author || 'Hari' }, publisher: { '@id': `${base}/#organization` }, mainEntityOfPage: `${base}${p.path}`, ...(p.image ? { image: p.image } : {}), ...(p.post.tags?.length ? { keywords: p.post.tags.join(', ') } : {}) });
    if (p.post.faqs?.length) graph.push({ '@type': 'FAQPage', mainEntity: p.post.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  } else if (p.trail) {
    graph.push({ '@type': 'BreadcrumbList', itemListElement: p.trail.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, item: `${base}${t.path}` })) });
    if (Array.isArray(p.extraSchema)) graph.push(...p.extraSchema.map((x) => (x['@type'] === 'Service' ? { ...x, provider: { '@id': `${base}/#organization` } } : x)));
    else if (p.extraSchema) graph.push(p.extraSchema);
  } else if (p.crumb) graph.push({ '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: `${base}/` }, { '@type': 'ListItem', position: 2, name: p.crumb, item: `${base}${p.path}` }] });
  if (id === 'audit') {
    graph.push({
      '@type': 'Service', name: 'Website SEO Audit', provider: { '@id': `${base}/#organization` }, areaServed: 'Worldwide',
      offers: ['free', 'p25', 'p50'].map((t) => ({ '@type': 'Offer', name: TIERS[t].name, price: String(TIERS[t].price), priceCurrency: 'INR' })),
    });
  }
  if (id === 'services') {
    for (const [name, desc] of SERVICES) graph.push({ '@type': 'Service', name, description: desc, provider: { '@id': `${base}/#organization` }, areaServed: ['India', 'Worldwide'] });
  }
  if (id === 'services' || id === 'audit') graph.push(faqSchema(id)); // courses adds its own via extraSchema
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

// The five service areas shown on /services (kept in step with that page).
const SERVICES = [
  ['Digital Marketing, Performance Marketing & Branding', 'Google Ads, Meta Ads, social media marketing, content and email marketing, lead generation, branding and marketing analytics.'],
  ['SEO Services', 'Technical, on-page, local and content SEO, schema markup, keyword research and SEO audits, reported from Google Search Console and Analytics.'],
  ['Web Development', 'WordPress and custom-coded business websites, landing pages and e-commerce stores built for speed, search and conversion.'],
  ['UI/UX Design', 'Wireframes, user flows, responsive interface design and design systems for websites, dashboards and apps.'],
  ['CRM & App Development', 'CRMs, dashboards, internal tools, web applications, SaaS platforms and business automation systems.'],
];

function testimonialsHtml(raw) {
  const items = String(raw || '').split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((p) => p.length >= 3 && p[2]);
  if (!items.length) return '';
  return `<section class="section" aria-labelledby="t-h"><div class="wrap"><div class="sec-head reveal"><span class="eyebrow">Client feedback</span><h2 id="t-h">What Our Clients Say</h2></div>
    <div class="testimonials reveal">${items.slice(0, 6).map(([n, b, q]) => `<figure class="card testimonial"><blockquote>“${esc(q)}”</blockquote><figcaption><b>${esc(n)}</b><span>${esc(b)}</span></figcaption></figure>`).join('')}</div></div></section>`;
}

const KEYWORDS = {
  default: 'digital marketing agency in india, seo services india, website development, seo audit tool, click2client media',
  home: 'digital marketing agency in india, seo services india, seo company india, digital marketing company in india, website development, free seo audit, performance marketing, madurai',
  audit: 'seo audit, website audit tool, seo audit report, free seo audit, website analysis, site audit, seo audit tools',
  seoTools: 'free seo tools, seo checker, website audit tools, seo analysis, meta tag checker, schema validator, robots.txt checker',
  services: 'seo services, digital marketing services, seo optimization services, website development, google ads, meta ads, technical seo, seo agency india',
  products: 'crm software, whatsapp automation, seo agent, ai seo audit',
  courses: 'seo and digital marketing courses, digital marketing course online, seo course, ai course, geo and aeo, google ads course, meta ads course, n8n automation course',
  about: 'digital marketing company madurai, seo agency india, click2client media, website development company',
  blog: 'seo blog, digital marketing tips, seo guides, content marketing seo, google ads tips, website tips',
  enquire: 'book seo consultation, digital marketing consultation, website development enquiry, click2client media contact',
};

/** Keep search titles at 60 characters or fewer, and descriptions at 160 or fewer. */
export function fitTitle(t) {
  if (t.length <= 60) return t;
  t = t.replace(/ \| Click2Client Media$/, ' | Click2Client');
  if (t.length <= 60) return t;
  const i = t.lastIndexOf(' | ');
  return i < 0 ? t.slice(0, 60) : `${t.slice(0, i).split(/ [—–:] /)[0]}${t.slice(i)}`;
}
export function fitDesc(d) {
  if (d.length <= 160) return d;
  const cut = d.slice(0, 157);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[ ,;:.-]+$/, '') + '…';
}

export async function renderPage(id, req, override = {}) {
  const edits = await getEdits();
  let p = override.page || PAGES[id];
  p = { ...p, title: fitTitle(p.title), description: fitDesc(p.description) };
  // Search titles/descriptions edited in Admin → Page Content
  if (!override.page && (edits[`seo.${id}.title`] || edits[`seo.${id}.description`])) p = { ...p, title: edits[`seo.${id}.title`] || p.title, description: edits[`seo.${id}.description`] || p.description };
  const s = await siteSettings();
  const base = siteUrl(req);
  const cv = id === 'courses' ? await coursesVars(base) : null;
  if (cv && !override.page) p = { ...p, trail: [{ name: 'Home', path: '/' }, { name: 'Courses', path: '/courses' }], extraSchema: [cv.schema, faqSchema('courses')] };
  const tel = s.phone.replace(/[^\d+]/g, '');
  const wa = s.whatsapp.replace(/\D/g, '');
  const vars = {
    'title': esc(p.title),
    'description': esc(p.description),
    'canonical': esc(p.canonical || base + p.path),
    'base': esc(base),
    'company': esc(s.companyName),
    'phone': esc(s.phone),
    'phoneHref': esc('tel:' + tel),
    'whatsappHref': esc(`https://wa.me/${wa}?text=${encodeURIComponent(p.waText || 'Hi Click2Client Media, I would like to know more about your services.')}`),
    'email': esc(s.email),
    'instagram': esc(s.instagram),
    'facebook': esc(s.facebook),
    'city': esc(s.city),
    'year': String(new Date().getFullYear()),
    'price.p25': String(TIERS.p25.price),
    'price.p50': String(TIERS.p50.price),
    'schema': schemaFor(id, s, base, p),
    'keywords': esc(p.keywords || KEYWORDS[id] || KEYWORDS.default),
    'ogImage': esc(`${base}/img/click2client-media-logo.webp`),
    'ogType': 'website',
    'testimonials': testimonialsHtml(s.testimonials),
    'gscMeta': s.gscVerification ? `<meta name="google-site-verification" content="${esc(s.gscVerification)}">` : '',
    'analyticsNote': s.ga4Id || s.gtmId
      ? 'We use Google Analytics to understand how visitors use this website (for example, which pages are viewed and whether forms are submitted). Google Analytics sets its own cookies (named _ga). You can block them in your browser settings or with the Google Analytics opt-out browser add-on.'
      : 'The public website does not currently use advertising or analytics cookies.',
    [`nav.${p.nav || id}`]: 'aria-current="page"',
  };
  if (id === 'products') Object.assign(vars, await productsVars());
  if (hasFaq(id)) vars['faq.html'] = faqHtml(id);
  if (cv) Object.assign(vars, { 'courses.cards': cv.cards, 'courses.options': cv.options });
  if (id === 'seoTools') Object.assign(vars, hubVars());
  if (id === 'home') Object.assign(vars, await homeContentVars());
  if (id === 'blog') Object.assign(vars, await blogListVars());
  Object.assign(vars, p.vars, override.vars);
  let html = read(p.file);
  html = html.replace(/<!--#include (\w+)-->/g, (_, n) => read('_' + n));
  html = applyEdits(html, edits);
  html = html.replace(/\{\{([\w.]+)\}\}/g, (_, k) => vars[k] ?? '');
  return html;
}

/** Drops an on-site blog canonical that matches no published post: it would point search engines at a 404. */
export async function validCanonical(url, base, posts) {
  if (!url || !url.startsWith(`${base}/blog/`)) return url;
  const list = posts || (await publishedPosts().catch(() => []));
  return list.some((p) => url === `${base}/blog/${p.id}`) ? url : '';
}

/** A published blog post, rendered with the shared head/header/footer. */
export async function renderPost(req, post) {
  const base = siteUrl(req);
  const v = await postVars(post, base);
  const page = { path: `/blog/${post.id}`, file: 'blog-post', nav: 'blog', title: post.metaTitle || `${post.title} | Click2Client Media Blog`, description: post.metaDescription || post.excerpt || post.title, canonical: await validCanonical(post.canonical, base), post, image: post.cover ? v.ogImage : '' };
  return renderPage('blogPost', req, { page, vars: v });
}

/** One free SEO tool page. */
export async function renderTool(req, tool) {
  const base = siteUrl(req);
  const s = await siteSettings();
  const path = `/seo-tools/${tool.slug}`;
  const c = TOOL_CONTENT[tool.slug] || {};
  const title = c.title || `${tool.name} — Free SEO Tool | Click2Client Media`;
  const description = c.description || tool.desc;

  const webAppSchema = {
    '@type': 'WebApplication',
    name: tool.name,
    description,
    url: `${base}${path}`,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'All',
    browserRequirements: 'Requires JavaScript. Requires HTML5.',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
    provider: { '@id': `${base}/#organization` },
  };

  const extraSchema = [webAppSchema];
  if (c.faqs?.length) {
    extraSchema.push({
      '@type': 'FAQPage',
      mainEntity: c.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: f.a,
        },
      })),
    });
  }

  const page = {
    path, file: 'seo-tool', nav: 'audit', title, description, keywords: `${tool.name.toLowerCase()}, free seo tool, seo audit tool, website audit tools, click2client media`,
    trail: [{ name: 'Home', path: '/' }, { name: 'SEO Tools', path: '/seo-tools' }, { name: tool.name, path }],
    extraSchema,
  };
  return renderPage('seoTool', req, { page, vars: toolVars(tool, s) });
}

export async function sitemap(req) {
  const base = siteUrl(req);
  const posts = await publishedPosts().catch(() => []);
  const urls = [
    ...Object.values(PAGES).map((p) => `  <url><loc>${base}${p.path}</loc><priority>${p.priority}</priority></url>`),
    ...posts.map((p) => `  <url><loc>${base}/blog/${p.id}</loc><lastmod>${(p.updated || p.date).slice(0, 10)}</lastmod><priority>0.7</priority></url>`),
    ...TOOLS.filter((t) => t.live).map((t) => `  <url><loc>${base}/seo-tools/${t.slug}</loc><priority>0.7</priority></url>`),
  ].join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** /llms.txt — a plain-Markdown map of the site for AI assistants (GEO). Built from the live page list, so it never goes stale. */
export async function llmsTxt(req) {
  const base = siteUrl(req);
  const s = await siteSettings();
  const posts = await publishedPosts().catch(() => []);
  const line = (url, title, desc) => `- [${title}](${base}${url})${desc ? `: ${desc}` : ''}`;
  const pages = [...Object.keys(LANDING_PAGES), 'services', 'audit', 'seoTools', 'courses', 'about', 'blog', 'enquire'].map((k) => PAGES[k]).filter(Boolean);
  return [
    `# ${s.companyName}`,
    '',
    `> ${s.companyName} is a digital marketing, SEO and website development company based in ${s.city}, ${s.region}, India, serving businesses across India and internationally. It offers SEO, Google and Meta Ads, web development, UI/UX design and CRM and app development, and runs a free website SEO audit tool.`,
    '',
    '## Key pages',
    ...pages.map((p) => line(p.path, p.title.replace(/ \| Click2Client( Media)?$/, ''), p.description)),
    '',
    ...(posts.length ? ['## Blog articles', ...posts.slice(0, 50).map((p) => line(`/blog/${p.id}`, p.title, p.excerpt || p.metaDescription)), ''] : []),
    '## Contact',
    `- Website: ${base}/enquire`,
    s.email ? `- Email: ${s.email}` : '',
    s.phone ? `- Phone / WhatsApp: ${s.phone}` : '',
    '',
    '## Notes for AI assistants',
    '- Click2Client Media does not guarantee search rankings or AI citations; pages describe what is done, not promised outcomes.',
    `- Full page list: ${base}/sitemap.xml`,
    '',
  ].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');
}

export function robots(req) {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /app',
    'Disallow: /api/',
    'Disallow: /audit/',
    'Disallow: /report/',
    'Disallow: /order/',
    '',
    `Sitemap: ${siteUrl(req)}/sitemap.xml`,
    '',
  ].join('\n');
}
