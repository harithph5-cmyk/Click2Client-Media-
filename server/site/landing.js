// Service landing pages. One data entry = one page (views/landing.html), listed
// in the sitemap and llms.txt automatically. Only describe work that is really
// offered: no invented results, client numbers or prices.

const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const table = (head, rows) => `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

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
    guide: [
      ['What is SEO?', '<p>Search engine optimisation (SEO) is improving a website so search engines can crawl and understand it, and show it for relevant searches. It earns unpaid visibility; it is not advertising.</p>'],
      ['How much does SEO cost in India?', '<p>There is no standard price. These are what change it:</p>' + table(['Factor', 'Why it changes the cost'], [['Website size and condition', 'More pages and errors mean more work'], ['Competition', 'Crowded searches need more content and authority'], ['Locations and languages', 'Each needs its own genuinely useful content'], ['Content', 'Writing it for you costs more than editing yours']])],
      ['How do I choose an SEO agency in Madurai?', '<ol><li>Ask for the monthly work in writing.</li><li>Ask to see real work and speak to a client.</li><li>Keep ownership of your domain, website and Google accounts.</li><li>Walk away from guaranteed rankings or bulk bought links.</li></ol>'],
    ],
    refs: [['Google: SEO Starter Guide', 'https://developers.google.com/search/docs/fundamentals/seo-starter-guide'], ['Google: spam policies', 'https://developers.google.com/search/docs/essentials/spam-policies']],
    faqs: [
      ['How much do SEO services cost?', 'It depends on the size of your website, how competitive your searches are and how much content is needed. We quote after a free audit, in writing, before any work starts.'],
      ['How long does SEO take to bring leads?', 'Technical fixes can show up in a few weeks, but competitive searches usually take three to six months or more. Anyone promising a first-page position by a fixed date is guessing.'],
      ['Why is my website not ranking on Google?', 'Common causes are pages Google cannot crawl or index, no page that matches the search, thin or duplicated content, slow mobile pages and few other sites referring to you. The free audit checks the on-site causes.'],
      ['Do you work with businesses in Coimbatore and Chennai?', 'Yes, online and on calls. Our base is Madurai and we do not have an office in those cities.'],
      ['What should I ask an SEO agency before hiring?', 'Ask what will be done each month, how it is reported, who owns the website and accounts, and to see real work. Be careful with guaranteed rankings or bought links.'],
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
    guide: [
      ['What is Local SEO?', '<p>Local SEO is the work that helps a business appear for searches tied to a place, including Google Maps. Google describes local results as based mainly on relevance, distance and prominence.</p>'],
    ],
    refs: [['Google: how to improve local ranking', 'https://support.google.com/business/answer/7091']],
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
    guide: [
      ['WordPress or custom development: what is the difference?', table(['Question', 'WordPress', 'Custom code'], [['Best for', 'Business sites, blogs, standard stores', 'Special workflows, dashboards, products'], ['Editing', 'You can edit in the dashboard', 'Usually needs a developer or a built admin'], ['Time and cost', 'Usually lower', 'Usually higher'], ['Upkeep', 'Regular theme and plugin updates', 'Updates to your own code and hosting']]) + '<p>See <a href="/wordpress-development">WordPress development</a> and <a href="/ecommerce-development">e-commerce development</a>.</p>'],
      ['How much does website development cost?', '<p>It depends on page count, design, content, features such as booking or payments, and upkeep. Ask for a written scope that lists what is included, and what hosting and domain will cost each year.</p>'],
    ],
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
    guide: [
      ['How can businesses generate qualified online leads?', '<ol><li>Choose one customer and one offer.</li><li>Send them to a page about exactly that offer.</li><li>Ask one or two qualifying questions in the form or chat.</li><li>Reply quickly and record every lead.</li><li>Spend more only on sources that produce customers.</li></ol><p>Channels: <a href="/google-ads">Google Ads</a>, <a href="/meta-ads">Meta Ads</a> and <a href="/local-seo-madurai">local SEO</a>.</p>'],
    ],
    faqs: [
      ['Is SEO better than Google Ads?', 'They do different jobs. Ads can bring enquiries within days but stop when you stop paying. SEO takes months and keeps working. Many businesses start with ads while SEO builds.'],
      ['What is the difference between Meta Ads and Google Ads?', 'Google Ads reach people already searching for something. Meta Ads show your offer to people by location and interest before they search.'],
      ['How much should a small business spend on ads?', 'Start with a small test budget you can afford to learn from, measure cost per enquiry, and increase only what works. The ad budget is paid to Google or Meta, separate from our fee.'],
      ['How do you measure return?', 'We count calls, WhatsApp messages and form enquiries per campaign, then compare spend with the customers you actually win.'],
    ],
  },
  aeoGeo: {
    path: '/aeo-geo-services',
    crumb: 'AEO Services',
    title: 'AEO Services | Answer Engine Optimization | Click2Client',
    description: 'Answer Engine Optimization services: direct answers, question-led pages and structured data so search engines can understand and quote your content.',
    h1: 'AEO Services: Answer Engine Optimization for Your Business',
    answer: 'Answer Engine Optimization (AEO) is writing and structuring your content so a search engine or assistant can find a direct, accurate answer on your page. It builds on good SEO and cannot guarantee a featured snippet or AI answer.',
    includes: [
      ['Question research', ['Questions your customers really ask', 'Search intent for each question', 'Gaps against current pages', 'A priority list']],
      ['Answer-ready pages', ['A direct answer under each question', 'Definitions, steps and comparison tables', 'Named author and update date', 'Links to the right service pages']],
      ['Technical support', ['Article, Organization and Breadcrumb schema', 'Crawl and render checks', 'Search Console tracking', 'Content refreshes']],
    ],
    fits: 'Businesses whose customers ask the same questions before buying: clinics, institutes, property, finance and software.',
    guide: [
      ['What is the difference between SEO, AEO and GEO?', table(['', 'SEO', 'AEO', 'GEO'], [['Goal', 'Rank pages in search results', 'Be the clear answer to a question', 'Be understood and referenced by generative AI'], ['Main work', 'Technical, content, links', 'Question-led content and structure', 'Brand facts, evidence, third-party mentions'], ['How to check', 'Search Console', 'Search Console and manual searches', 'Repeated test prompts and referral traffic']]) + '<p>The three overlap. See our <a href="/geo-services">GEO services</a> for the AI side and <a href="/seo-services-madurai">SEO services</a> for the foundation.</p>'],
      ['How do you write an answer-ready page?', '<ol><li>Use the customer’s question as the heading.</li><li>Answer it in the first two or three sentences.</li><li>Add detail, an example or a table.</li><li>Say who wrote it and when it was updated.</li><li>Link to the service or guide that goes further.</li></ol>'],
    ],
    refs: [['Google: structured data introduction', 'https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data'], ['Google: SEO Starter Guide', 'https://developers.google.com/search/docs/fundamentals/seo-starter-guide']],
    faqs: [
      ['What is Answer Engine Optimization?', 'It is writing and structuring content so an answer engine can find a direct, accurate answer on your page, for example in featured snippets or AI summaries.'],
      ['Does FAQ schema give me FAQ rich results?', 'Usually not. Google shows FAQ rich results for very few sites. The visible questions and answers are still useful to visitors and machines.'],
      ['Does structured data improve AI visibility?', 'It helps machines read your facts correctly, but on its own it does not guarantee rankings, rich results or AI citations.'],
    ],
  },
  geo: {
    path: '/geo-services',
    crumb: 'GEO Services',
    title: 'GEO Services | Generative Engine Optimization',
    description: 'GEO services to help AI systems such as ChatGPT, Gemini and Perplexity find, understand and correctly describe your business. No citation guarantees.',
    h1: 'GEO Services: Generative Engine Optimization for AI Search',
    answer: 'Generative Engine Optimization (GEO) is improving how generative AI systems discover, understand and refer to a brand when they compose an answer. Nobody controls what an AI system says, so we do not guarantee mentions or citations.',
    includes: [
      ['Brand entity', ['One consistent business description', 'Founder, location and services stated clearly', 'Organization, Person and Service schema', 'Profiles and listings that agree']],
      ['Content and evidence', ['Service pages that answer plainly', 'Case studies from real work', 'Original local observations or research', 'Authoritative references']],
      ['Mentions and measurement', ['Relevant third-party mentions', 'A fixed set of test prompts', 'Accuracy checks and corrections at source', 'AI referral tracking in GA4']],
    ],
    fits: 'Businesses with a working website and real expertise to show, that want to be ready as customers ask AI assistants for recommendations.',
    guide: [
      ['How does AI-powered discovery work?', '<p>Assistants draw on what they learned in training and, in many products, on pages retrieved from search at the time of the question. Pages that cannot be crawled, or facts that conflict between sources, are harder to use. The exact methods differ by platform and are not fully published.</p>'],
      ['How is GEO different from SEO and AEO?', table(['Approach', 'Focus'], [['SEO', 'Ranking pages in search results'], ['AEO', 'Giving a direct answer to a specific question'], ['GEO', 'How a brand is understood and referenced in generated answers']])],
      ['What is our GEO method?', '<ol><li><b>Baseline:</b> ask a fixed set of customer questions on several assistants and record what appears.</li><li><b>Entity clean-up:</b> make name, founder, location and services agree everywhere.</li><li><b>Content:</b> publish clear service pages, guides and real case studies.</li><li><b>Mentions:</b> earn listings, partner and editorial references that are relevant.</li><li><b>Re-test monthly:</b> repeat the same questions and report changes, including none.</li></ol>'],
      ['How do you measure AI visibility?', '<p>We record whether your brand appears for each test question, whether the facts are right, which sources are cited, and visits and enquiries that GA4 shows as coming from AI platforms. Answers vary between runs, so treat this as a trend, not a rank.</p>'],
    ],
    refs: [['Google: AI features and your website', 'https://developers.google.com/search/docs/appearance/ai-features']],
    faqs: [
      ['How can my business appear in AI search?', 'No one can place you there. You can improve the chances with crawlable pages, consistent business details, genuine reviews and mentions on other trusted websites.'],
      ['Is llms.txt or schema enough for AI visibility?', 'No. No single file or markup guarantees that an AI system will find, use or cite you.'],
      ['How long does GEO take?', 'There is no fixed time. Fixing wrong or missing facts is quick; building evidence and mentions takes months.'],
    ],
  },
  wordpress: {
    path: '/wordpress-development',
    crumb: 'WordPress Development',
    title: 'WordPress Developer in Madurai | Click2Client',
    description: 'WordPress developer in Madurai for business websites, Elementor and WooCommerce, redesigns, speed and fixes. You own the site and the logins.',
    h1: 'WordPress Developer in Madurai',
    answer: 'We build and fix WordPress websites for businesses that want to edit their own content: business sites, Elementor designs and WooCommerce stores, with ownership and logins handed to you.',
    includes: [
      ['New websites', ['Theme setup and custom design', 'Elementor pages', 'WooCommerce', 'Contact and WhatsApp buttons']],
      ['Existing websites', ['Redesign without losing URLs', 'Speed clean-up', 'Plugin and theme updates', 'Bug fixing']],
      ['Care', ['Backups', 'Security basics', 'Editing guidance', 'SEO plugin setup']],
    ],
    fits: 'Owners who want to change text, photos and offers themselves without calling a developer each time.',
    guide: [
      ['What should you prepare before a WordPress project?', '<ul><li>Your logo, photos and a list of services or products.</li><li>Two or three websites you like, and what you like about them.</li><li>Domain and hosting logins, if you already have them.</li><li>The one action you most want visitors to take.</li></ul>'],
      ['How do you keep a WordPress site healthy?', '<p>Take backups, update WordPress, themes and plugins on a schedule, remove plugins you do not use, use strong unique passwords and check the enquiry form still delivers.</p>'],
    ],
    faqs: [
      ['Can you redesign my existing WordPress site?', 'Yes. We back it up first, keep your addresses where possible and redirect any that must change, so search visibility is protected.'],
      ['Do I need to pay for hosting and a domain?', 'Yes, those are paid to the provider and should be registered in your name. We help you choose and set them up.'],
      ['Are premium plugins needed?', 'Often not. If one is worth paying for, we tell you the cost before using it.'],
    ],
  },
  ecommerce: {
    path: '/ecommerce-development',
    crumb: 'E-commerce Development',
    title: 'E-commerce Website Development | Click2Client',
    description: 'E-commerce website development with WooCommerce or custom code: product catalogue, payments, shipping, order messages and search-friendly product pages.',
    h1: 'E-commerce Website Development',
    answer: 'We build online stores where customers can browse, pay and get order updates, and where you can manage products, stock and orders yourself.',
    includes: [
      ['Store', ['Products and categories', 'Cart and checkout', 'Payment gateway setup', 'Shipping rules']],
      ['Selling', ['Order notifications', 'WhatsApp ordering option', 'Coupons', 'Mobile-first design']],
      ['Growth', ['Product page SEO', 'Analytics and purchase tracking', 'Ad pixels', 'Training']],
    ],
    fits: 'Retailers, makers and wholesalers in Madurai and across India who want to sell beyond walk-in customers.',
    guide: [
      ['WooCommerce or a custom store: which fits?', table(['Question', 'WooCommerce', 'Custom store'], [['Best for', 'Standard catalogues and checkout', 'Unusual pricing, booking or workflows'], ['Managing products', 'WordPress dashboard', 'An admin built for you'], ['Starting effort', 'Lower', 'Higher']])],
      ['What makes a product page sell?', '<p>Clear photos, a plain description, price and delivery cost shown early, stock status, return policy and an easy way to ask a question.</p>'],
    ],
    faqs: [
      ['What do I need before starting an online store?', 'Product list with prices and photos, a shipping plan, return policy, and the business documents your payment gateway asks for.'],
      ['Which payment gateway can I use?', 'Indian stores commonly use providers such as Razorpay or Cashfree. You open the account in your own name and we connect it.'],
      ['What affects the cost of an online store?', 'Number of products, design work, variations, payment and shipping integrations, and who prepares the content.'],
    ],
  },
  googleAds: {
    path: '/google-ads',
    crumb: 'Google Ads Management',
    title: 'Google Ads Agency in Madurai | Click2Client',
    description: 'Google Ads management in Madurai: search campaigns, keywords and exclusions, landing pages, call and form tracking. Ad budget stays in your account.',
    h1: 'Google Ads Management in Madurai',
    answer: 'Google Ads shows your business to people at the moment they search. We set up the campaigns, choose and exclude keywords, track calls and forms, and keep cutting what does not bring enquiries.',
    includes: [
      ['Setup', ['Account in your name', 'Keyword and location targeting', 'Ad copy', 'Conversion tracking']],
      ['Management', ['Search term review', 'Negative keywords', 'Bid and budget changes', 'Ad testing']],
      ['Reporting', ['Spend and enquiries', 'Cost per enquiry', 'What we changed', 'Next steps']],
    ],
    fits: 'Services people search for when they need them: clinics, repairs, coaching admissions, property, travel and B2B suppliers.',
    guide: [
      ['What decides what you pay per click?', '<p>Google Ads runs an auction. What you pay depends on competition for the search, your bid and the quality and relevance of your ad and landing page.</p>'],
      ['What should be ready before you advertise?', '<ul><li>A page about the exact service being advertised.</li><li>Call, form and WhatsApp tracking.</li><li>Someone who answers enquiries quickly.</li><li>A test budget and the cost per customer you can accept.</li></ul>'],
    ],
    faqs: [
      ['How quickly can Google Ads bring enquiries?', 'Ads can run as soon as they are approved, often within a day. Reaching a good cost per enquiry takes a few weeks of adjustment.'],
      ['Is the ad budget part of your fee?', 'No. You pay Google directly for clicks; our management fee is separate.'],
      ['Do you guarantee a number of leads?', 'No. We can estimate from keyword data and then show you the actual results.'],
    ],
  },
  metaAds: {
    path: '/meta-ads',
    crumb: 'Meta Ads Management',
    title: 'Meta Ads Agency in Madurai | Facebook & Instagram Ads',
    description: 'Facebook and Instagram ads in Madurai: audiences, creatives, WhatsApp and lead-form campaigns, pixel tracking and cost-per-enquiry reporting.',
    h1: 'Meta Ads (Facebook and Instagram) in Madurai',
    answer: 'Meta Ads put your offer in front of people on Facebook and Instagram by location, age and interest, and can send them straight to WhatsApp, a lead form or a landing page.',
    includes: [
      ['Campaigns', ['WhatsApp message ads', 'Lead form ads', 'Landing page traffic', 'Remarketing']],
      ['Creative', ['Images and short videos', 'Ad copy in English or Tamil', 'Offer testing', 'Refresh when results drop']],
      ['Tracking', ['Meta Pixel setup', 'Lead follow-up', 'Cost per enquiry', 'Ad account in your name']],
    ],
    fits: 'Offers people discover visually: admissions, property launches, boutiques, food, events and new openings.',
    guide: [
      ['WhatsApp ads, lead forms or a landing page?', table(['Option', 'Good for', 'Watch for'], [['WhatsApp message', 'Quick questions and local services', 'Replies must be fast'], ['Lead form', 'Admissions, property, events', 'Add a qualifying question'], ['Landing page', 'Offers needing explanation', 'Page must load fast on mobile']])],
      ['What should be ready before you advertise?', '<ul><li>A Facebook Page and Instagram account you control.</li><li>One clear offer.</li><li>Real photos or short videos.</li><li>A person and a script for following up leads.</li></ul>'],
    ],
    faqs: [
      ['Are Meta Ads or Google Ads better for local business?', 'Google reaches people already searching; Meta creates interest before they search. The right one depends on how your customers decide.'],
      ['What budget should I start with?', 'A small daily budget you can afford to test for two weeks, then increase only what brings real enquiries.'],
      ['Why do I get messages but no sales?', 'Often the targeting or offer attracts the wrong people, or replies are slow. We check both.'],
    ],
  },
  uiux: {
    path: '/ui-ux-design',
    crumb: 'UI/UX Design',
    title: 'UI/UX Design Services | Click2Client',
    description: 'UI/UX design for websites, dashboards and apps: user flows, wireframes, responsive interface design and design systems your developers can build from.',
    h1: 'UI/UX Design Services',
    answer: 'UX design decides what users need to do and in what order; UI design decides how each screen looks and behaves. We deliver both so the product is easy to use and straightforward to build.',
    includes: [
      ['Structure', ['User flows', 'Wireframes', 'Content layout', 'Prototype']],
      ['Interface', ['Responsive screens', 'Components', 'Design system', 'Accessibility basics']],
      ['Handover', ['Design files', 'Developer notes', 'Build support', 'Revisions as agreed']],
    ],
    fits: 'Teams building a new product or fixing a website, app or dashboard that users find confusing.',
    guide: [
      ['What happens in a design project?', '<ol><li>Agree who the users are and the tasks that matter.</li><li>Map the flows.</li><li>Wireframe and correct them while changes are cheap.</li><li>Design the screens and components.</li><li>Try them with a few real users, then hand over.</li></ol>'],
      ['What do you receive?', '<p>Screen designs for the agreed sizes, reusable components, a clickable prototype where useful, and notes your developers can build from.</p>'],
    ],
    faqs: [
      ['What is the difference between UI and UX?', 'UX is how easy it is to complete a task; UI is the visual and interactive layer on each screen.'],
      ['Can you design for a product our developers will build?', 'Yes. You receive the design files and notes they need.'],
      ['Do you redesign existing apps?', 'Yes. We start by finding where users get stuck, then redesign those flows first.'],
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
    guide: [
      ['What is CRM software development?', '<p>CRM (customer relationship management) software records leads and customers, what was said and what happens next. Developing one means building it around your own sales steps, roles and reports.</p>'],
    ],
    faqs: [
      ['What is custom CRM development?', 'Building a system to track your leads and customers that matches your own sales steps, instead of adapting your work to a ready-made tool.'],
      ['How much does a custom CRM cost?', 'It depends on users, workflows and integrations. If a ready-made tool will serve you better and cheaper, we will say so.'],
      ['How can automation reduce manual work?', 'It records leads automatically, sends first replies, reminds the right person to follow up and builds reports without copying data by hand.'],
    ],
  },
};

// Hero illustration per page (public/img/illustrations).
const ART = {
  seoMadurai: ['seo-services', 'A business reaching the top of search results'],
  localSeoMadurai: ['local-seo', 'A business pinned on the map with call and WhatsApp buttons'],
  webMadurai: ['website-development', 'A responsive website on laptop and phone'],
  marketingMadurai: ['digital-marketing', 'Social media ads and a campaign dashboard'],
  aeoGeo: ['aeo-answers', 'A customer question answered directly'],
  geo: ['geo-entity', 'A brand connected to its sources and AI answers'],
  wordpress: ['wordpress', 'A website editor with content blocks'],
  ecommerce: ['ecommerce', 'An online store with cart and checkout'],
  googleAds: ['google-ads', 'A sponsored search result with call tracking'],
  metaAds: ['meta-ads', 'A social media ad that starts a WhatsApp chat'],
  uiux: ['digital-presence', 'Interface layouts across devices'],
  crm: ['crm-pipeline', 'Leads moving through a sales pipeline'],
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
    'lp.art': ART[id][0],
    'lp.artAlt': esc(ART[id][1]),
    'lp.h1': esc(p.h1),
    'lp.answer': esc(p.answer),
    'lp.includes': p.includes.map(([h, items]) => `<article class="svc"><h3>${esc(h)}</h3><ul>${list(items)}</ul></article>`).join(''),
    'lp.fits': esc(p.fits),
    'lp.steps': STEPS.map(([h, t], i) => `<li><b>0${i + 1}</b><h3>${esc(h)}</h3><p>${esc(t)}</p></li>`).join(''),
    'lp.faqs': p.faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join(''),
    'lp.related': Object.entries(LANDING).filter(([k]) => k !== id).map(([, o]) => `<a class="btn outline" href="${o.path}">${esc(o.crumb)}</a>`).join(''),
    'lp.service': encodeURIComponent(p.crumb),
    'lp.guide': p.guide ? `<section class="section tight"><div class="wrap bl-prose">${p.guide.map(([h, body]) => `<h2>${esc(h)}</h2>${body}`).join('')}${p.refs ? `<h3>References</h3><ul>${p.refs.map(([t, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')}</ul>` : ''}<p><small>By <a href="/about">Hari</a>, Founder, Click2Client Media · Updated 30 November 2026</small></p></div></section>` : '',
  },
}]));
