// Service landing pages. One data entry = one page (views/landing.html), listed
// in the sitemap and llms.txt automatically. Only describe work that is really
// offered: no invented results, client numbers or prices.

const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const STEPS = [
  ['Understand', 'A call or WhatsApp chat about your business, your customers and what counts as a good enquiry.'],
  ['Check', 'We look at your website, Google presence and competitors, and show you what we found.'],
  ['Plan', 'You get a written scope, timeline and price before any work starts.'],
  ['Deliver & report', 'We do the work and report on what changed: visibility, traffic and enquiries.'],
];

const LANDING = {
  seoMadurai: {
    path: '/seo-services-madurai',
    crumb: 'SEO Services in Madurai',
    title: 'SEO Agency in Madurai | SEO Services | Click2Client',
    description: 'SEO services in Madurai: technical SEO, on-page SEO, content and off-page work to get your business found on Google. Start with a free website audit.',
    h1: 'SEO Services in Madurai for Businesses That Want Enquiries',
    answer: 'Click2Client Media is a Madurai-based SEO agency. We fix what stops Google from reading your website, build pages around the searches your customers make, and report on visibility and enquiries from Google Search Console and Analytics.',
    includes: [
      ['Technical SEO', ['Crawl and indexing fixes', 'Page speed and mobile usability', 'Sitemap, robots.txt, canonicals', 'Schema markup']],
      ['Pages and content', ['Keyword research for your market', 'Titles, headings and internal links', 'Service and location pages', 'Helpful articles']],
      ['Authority and reporting', ['Business listings and citations', 'Relevant mentions and links', 'Search Console and GA4 setup', 'Monthly report of work and results']],
    ],
    fits: 'Clinics, schools and colleges, builders and promoters, car dealers, manufacturers, retailers and service businesses in and around Madurai whose customers search before they call.',
    faqs: [
      ['How much do SEO services cost?', 'It depends on the size of your website, how competitive your searches are and how much content is needed. We quote after a free audit, in writing, before any work starts.'],
      ['How long does SEO take to bring leads?', 'Technical fixes can show up in a few weeks, but competitive searches usually take three to six months or more. Anyone promising a first-page position by a fixed date is guessing.'],
      ['Why is my website not ranking on Google?', 'Common causes are pages Google cannot crawl or index, no page that matches the search, thin or duplicated content, slow mobile pages and few other sites referring to you. The free audit checks the on-site causes.'],
      ['How do I choose an SEO agency in Madurai?', 'Ask what will be done each month, how it is reported, who owns the website and accounts, and to see real work. Be careful with guaranteed rankings or bought links.'],
    ],
  },
  localSeoMadurai: {
    path: '/local-seo-madurai',
    crumb: 'Local SEO in Madurai',
    title: 'Local SEO & Google Maps SEO in Madurai | Click2Client',
    description: 'Local SEO services in Madurai: Google Business Profile setup, Google Maps visibility, reviews process and local pages that bring calls and visits.',
    h1: 'Local SEO and Google Maps Visibility in Madurai',
    answer: 'Local SEO helps your business appear when people nearby search on Google and Google Maps. It mainly depends on a complete Google Business Profile, consistent name, address and phone details, genuine reviews and a website that clearly says what you do and where.',
    includes: [
      ['Google Business Profile', ['Setup or clean-up and verification help', 'Categories, services and description', 'Real photos and regular posts', 'Question and review replies']],
      ['Local presence', ['Consistent business details everywhere', 'Justdial, Bing Places, Apple and other listings', 'A page for your service and area', 'LocalBusiness schema']],
      ['Reviews and tracking', ['A simple way to ask real customers for reviews', 'Call, WhatsApp and direction tracking', 'Monthly visibility report', 'No bought or fake reviews, ever']],
    ],
    fits: 'Clinics and hospitals, restaurants and bakeries, tuition and training centres, showrooms, salons, repair services and any business customers visit or call locally.',
    faqs: [
      ['How can my business rank on Google Maps?', 'Verify your Google Business Profile, choose accurate categories, keep details consistent, add real photos and ask real customers for reviews. Distance from the searcher also matters and cannot be changed.'],
      ['What is the difference between local SEO and normal SEO?', 'Local SEO targets searches tied to a place, including Google Maps results. Normal SEO targets website results for searches from anywhere.'],
      ['I do not have a website. Can I still do local SEO?', 'Yes, you can start with Google Business Profile. A website then helps you explain services, answer questions and collect enquiries.'],
      ['Can you remove a bad review?', 'Only Google can remove a review, and only if it breaks Google policy. We help you report those and reply calmly to the rest.'],
    ],
  },
  webMadurai: {
    path: '/website-development-madurai',
    crumb: 'Website Development in Madurai',
    title: 'Website Development Company in Madurai | Click2Client',
    description: 'Website design and development in Madurai: WordPress, custom websites, landing pages and online stores built mobile-first, search-ready and for enquiries.',
    h1: 'Website Design and Development in Madurai',
    answer: 'We build WordPress and custom-coded websites for businesses in Madurai: mobile-first, set up for Google from the first day, with WhatsApp, call and enquiry buttons where visitors need them.',
    includes: [
      ['What we build', ['Business and corporate websites', 'Landing pages for ads', 'WooCommerce online stores', 'Custom websites and web apps']],
      ['Included from the start', ['Mobile-first design', 'Page titles, headings and sitemap', 'WhatsApp, call and enquiry form', 'Analytics and Search Console setup']],
      ['After launch', ['Handover of logins and ownership', 'Guidance on updating content', 'Fixes and maintenance on request', 'SEO and ads if you want growth']],
    ],
    fits: 'New businesses that need a first website, and established ones whose current site is slow, hard to use on a phone or brings no enquiries.',
    faqs: [
      ['How much does a business website cost?', 'The price depends on the number of pages, design work, content and features such as online payment or booking. We send a written quote after a short call.'],
      ['How long does it take to build a website?', 'A small business website usually takes one to three weeks once content and photos are ready. Online stores and custom systems take longer.'],
      ['Should I choose WordPress or custom development?', 'WordPress suits most business websites and blogs because you can edit it yourself. Custom code suits special workflows, dashboards or products.'],
      ['What makes a website SEO-friendly?', 'Pages Google can crawl, one clear topic per page, descriptive titles and headings, fast loading on mobile, internal links and structured data.'],
    ],
  },
  marketingMadurai: {
    path: '/digital-marketing-madurai',
    crumb: 'Digital Marketing in Madurai',
    title: 'Digital Marketing Agency in Madurai | Click2Client',
    description: 'Digital marketing in Madurai: Google Ads, Meta Ads, social media and creatives, with tracking that shows which campaigns bring calls and WhatsApp leads.',
    h1: 'Digital Marketing in Madurai: Ads That Are Measured to the Enquiry',
    answer: 'We plan and run Google Ads, Meta (Facebook and Instagram) Ads and social media for Madurai businesses, and set up tracking so you can see which campaign brought each call, form or WhatsApp message.',
    includes: [
      ['Advertising', ['Google Search Ads', 'Facebook and Instagram Ads', 'Remarketing', 'Campaign landing pages']],
      ['Social and creative', ['Content calendar', 'Posts and ad creatives', 'Page handling', 'Brand consistency']],
      ['Measurement', ['Conversion tracking', 'Lead follow-up on WhatsApp', 'Cost per enquiry reporting', 'You own the ad accounts']],
    ],
    fits: 'Businesses that need enquiries soon: admissions, property launches, clinic services, offers, events and new openings.',
    faqs: [
      ['Is SEO better than Google Ads?', 'They do different jobs. Ads can bring enquiries within days but stop when you stop paying. SEO takes months and keeps working. Many businesses start with ads while SEO builds.'],
      ['What is the difference between Meta Ads and Google Ads?', 'Google Ads reach people already searching for something. Meta Ads show your offer to people by location and interest before they search.'],
      ['How much should a small business spend on ads?', 'Start with a small test budget you can afford to learn from, measure cost per enquiry, and increase only what works. The ad budget is paid to Google or Meta, separate from our fee.'],
      ['How do you measure return?', 'We count calls, WhatsApp messages and form enquiries per campaign, then compare spend with the customers you actually win.'],
    ],
  },
  aeoGeo: {
    path: '/aeo-geo-services',
    crumb: 'AEO & GEO Services',
    title: 'AEO & GEO Services for AI Search | Click2Client',
    description: 'Answer Engine and Generative Engine Optimization: help ChatGPT, Gemini, Perplexity and Google AI results understand and correctly describe your business.',
    h1: 'AEO and GEO Services: Be Understood by Answer Engines and AI Search',
    answer: 'AEO (Answer Engine Optimization) structures your content so search engines can lift a clear answer from it. GEO (Generative Engine Optimization) improves how AI systems such as ChatGPT, Gemini and Perplexity find, understand and refer to your brand. Both build on good SEO, and neither can guarantee a citation.',
    includes: [
      ['Answer-ready content', ['Questions your customers really ask', 'Direct answers and comparison tables', 'FAQ and article structure', 'Links to the right service pages']],
      ['Clear brand entity', ['Consistent name, founder and services', 'Organization and Service schema', 'Profiles and listings that agree', 'llms.txt and crawlability checks']],
      ['Visibility checks', ['A fixed set of test questions', 'Record where your brand appears', 'Correct wrong information at source', 'Track AI referral visits in GA4']],
    ],
    fits: 'Businesses that already have a working website and want to be ready as customers start asking AI assistants for recommendations.',
    faqs: [
      ['What is Answer Engine Optimization?', 'It is writing and structuring content so an answer engine can find a direct, accurate answer on your page, for example in featured snippets or AI summaries.'],
      ['What is Generative Engine Optimization?', 'It is improving how generative AI systems discover, understand and reference a brand when they compose an answer.'],
      ['How can my business appear in ChatGPT recommendations?', 'No one can place you there. You can improve the chances by having clear crawlable pages, consistent business details, genuine reviews and mentions on other trusted websites.'],
      ['Does structured data improve AI visibility?', 'It helps machines read your facts correctly, but on its own it does not guarantee rankings, rich results or AI citations.'],
    ],
  },
  crm: {
    path: '/crm-automation',
    crumb: 'CRM & Business Automation',
    title: 'CRM Development & Business Automation | Click2Client',
    description: 'Custom CRM, WhatsApp automation, dashboards and internal tools that keep every lead in one place and replace spreadsheet follow-ups.',
    h1: 'Custom CRM and Business Automation',
    answer: 'We build CRMs, dashboards and automations around how your team already works, so every lead from your website, ads and WhatsApp is recorded, assigned and followed up.',
    includes: [
      ['CRM', ['Leads and customers in one place', 'Stages, owners and reminders', 'Roles and permissions', 'Reports']],
      ['Automation', ['Website and ad lead capture', 'WhatsApp replies and follow-ups', 'Notifications to your team', 'Connections between your tools']],
      ['Custom systems', ['Dashboards', 'Internal tools', 'SaaS products', 'Training and handover']],
    ],
    fits: 'Teams that lose enquiries across phones, notebooks and spreadsheets, such as institutes, property sales teams, dealers and service companies.',
    faqs: [
      ['What is custom CRM development?', 'Building a system to track your leads and customers that matches your own sales steps, instead of adapting your work to a ready-made tool.'],
      ['How much does a custom CRM cost?', 'It depends on users, workflows and integrations. If a ready-made tool will serve you better and cheaper, we will say so.'],
      ['How can automation reduce manual work?', 'It records leads automatically, sends first replies, reminds the right person to follow up and builds reports without copying data by hand.'],
    ],
  },
};

const list = (items) => items.map((i) => `<li>${esc(i)}</li>`).join('');

/** Entries for PAGES in render.js. */
export const LANDING_PAGES = Object.fromEntries(Object.entries(LANDING).map(([id, p]) => [id, {
  path: p.path,
  file: 'landing',
  nav: 'services',
  title: p.title,
  description: p.description,
  priority: '0.9',
  keywords: `${p.crumb.toLowerCase()}, click2client media`,
  waText: `Hi Click2Client Media, I am interested in ${p.crumb}. My business is: `,
  trail: [{ name: 'Home', path: '/' }, { name: 'Services', path: '/services' }, { name: p.crumb, path: p.path }],
  extraSchema: [
    { '@type': 'Service', name: p.crumb, description: p.description, areaServed: ['Madurai', 'Tamil Nadu', 'India'] },
    { '@type': 'FAQPage', mainEntity: p.faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ],
  vars: {
    'lp.crumb': esc(p.crumb),
    'lp.h1': esc(p.h1),
    'lp.answer': esc(p.answer),
    'lp.includes': p.includes.map(([h, items]) => `<article class="svc"><h3>${esc(h)}</h3><ul>${list(items)}</ul></article>`).join(''),
    'lp.fits': esc(p.fits),
    'lp.steps': STEPS.map(([h, t], i) => `<li><b>0${i + 1}</b><h3>${esc(h)}</h3><p>${esc(t)}</p></li>`).join(''),
    'lp.faqs': p.faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join(''),
    'lp.related': Object.entries(LANDING).filter(([k]) => k !== id).map(([, o]) => `<a class="btn outline" href="${o.path}">${esc(o.crumb)}</a>`).join(''),
    'lp.service': encodeURIComponent(p.crumb),
  },
}]));
