// Snapshot of featured guides and counts across the 16 blog hubs (scanned from sibling oriz-blog-* repos on 2026-12-11).
export interface FeaturedPost {
  readonly hub: string;
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly category: string;
  readonly type: 'pillar' | 'supporting';
  readonly published: string;
  readonly ymyl: boolean;
}

export interface HubStats {
  readonly count: number;
  readonly categories: readonly string[];
}

export const HUB_STATS: Readonly<Record<string, HubStats>> = {
  invest: {
    count: 33,
    categories: [
      'crypto',
      'global-investing',
      'gold-and-alternatives',
      'investor-toolkit',
      'mutual-funds',
      'planning',
      'retirement-and-savings',
      'stocks',
    ],
  },
  tax: {
    count: 28,
    categories: [
      'capital-gains',
      'global-tax',
      'gst-for-individuals',
      'income-tax',
      'itr-filing',
      'nri-and-cross-border',
      'tds-tcs',
    ],
  },
  banking: {
    count: 30,
    categories: [
      'accounts-deposits',
      'credit-cards',
      'credit-score',
      'general-insurance',
      'health-insurance',
      'life-insurance',
      'loans',
      'upi-payments',
    ],
  },
  careers: {
    count: 38,
    categories: [
      'career-growth',
      'india-vs-world-pay',
      'job-search',
      'offers-job-change',
      'salary-ctc',
      'tech-careers',
      'workplace-rights',
    ],
  },
  business: {
    count: 31,
    categories: [
      'creators',
      'gst',
      'invoicing-payments',
      'loans-schemes',
      'marketing',
      'selling-online',
      'setup-compliance',
      'startups',
    ],
  },
  tech: {
    count: 52,
    categories: [
      'computers-and-home-tech',
      'developer-and-web',
      'devices-and-apps',
      'phones-and-wearables',
      'privacy-and-security',
      'productivity-and-accessibility',
      'scams-and-fraud',
      'smart-buying-india',
    ],
  },
  ai: {
    count: 33,
    categories: [
      'ai-media',
      'assistants',
      'automation',
      'coding-agents',
      'indian-language-ai',
      'local-ai',
      'pricing',
      'prompts',
    ],
  },
  gov: {
    count: 37,
    categories: [
      'consumer-rights',
      'everyday-law',
      'ids-documents',
      'nri-life',
      'rti-grievances',
      'schemes-benefits',
      'study-abroad',
      'visas-immigration',
    ],
  },
  learn: {
    count: 15,
    categories: ['books-reading', 'english', 'exams', 'languages', 'science-space', 'study-skills'],
  },
  health: {
    count: 37,
    categories: [
      'conditions-and-prevention',
      'fitness-and-training',
      'healthcare-access-and-costs',
      'mental-health',
      'nutrition-and-weight',
      'sports-and-performance',
      'womens-and-mens-health',
      'yoga-meditation-and-spirituality',
    ],
  },
  family: {
    count: 32,
    categories: [
      'family-money-and-paperwork',
      'kids-and-teens',
      'pets',
      'pregnancy-and-baby',
      'relationships-and-marriage',
      'senior-living-and-caregiving',
      'weddings',
    ],
  },
  home: {
    count: 31,
    categories: [
      'buying-selling',
      'environment',
      'farming',
      'gardening',
      'home-improvement',
      'interiors-decor',
      'land-records',
      'renting-societies',
    ],
  },
  food: {
    count: 31,
    categories: [
      'baking',
      'dining-out',
      'everyday-eating',
      'fermentation-and-drinks',
      'indian-regional',
      'kitchen-gear',
      'labels-and-safety',
      'technique',
    ],
  },
  travel: {
    count: 32,
    categories: [
      'cars',
      'driving',
      'india-travel',
      'international',
      'things-to-do',
      'travel-rewards',
      'trip-planning',
      'two-wheelers',
    ],
  },
  style: {
    count: 32,
    categories: [
      'accessories',
      'beauty-labels-and-safety',
      'clothing-and-fit',
      'grooming-and-fragrance',
      'hair-and-makeup',
      'jewellery-and-gold',
      'skincare',
      'smart-shopping',
    ],
  },
  leisure: {
    count: 33,
    categories: [
      'collecting-and-hobbies',
      'crafts',
      'design-and-art',
      'games-and-puzzles',
      'movies-tv',
      'music',
      'photography',
      'video-games',
    ],
  },
};

export const FEATURED_POSTS: readonly FeaturedPost[] = [
  {
    hub: 'invest',
    slug: 'mutual-funds-india-guide',
    title: 'Mutual funds in India: the complete guide for 2026',
    description:
      'How Indian mutual funds work, how SEBI sorts them, what they really cost under the 2026 rules, how they are taxed in tax year 2026-27, and how to read, buy, track and review them. With global comparisons.',
    category: 'mutual-funds',
    type: 'pillar',
    published: '2026-12-11',
    ymyl: true,
  },
  {
    hub: 'tax',
    slug: 'gst-for-individuals-india-complete-guide',
    title:
      'GST for individuals in India: the 5%, 18% and 40% slabs, what you pay on daily spending, housing, services and side income',
    description:
      "A complete consumer guide to Goods and Services Tax in India after the 22 September 2025 rate reform: the three-slab structure, what got cheaper, GST on insurance, bank and card fees, food delivery, rent, flats and society maintenance, how to read a GST invoice and spot a fake GSTIN, when an individual must register, and how India's GST compares with VAT and sales tax abroad.",
    category: 'gst-for-individuals',
    type: 'pillar',
    published: '2026-12-11',
    ymyl: true,
  },
  {
    hub: 'banking',
    slug: 'credit-cards-india-complete-guide',
    title: 'Credit cards in India: the complete guide to bills, interest, fees, rewards and your rights',
    description:
      'How Indian credit cards really work in 2026: billing cycles, the interest-free period, the minimum-due trap, RBI card rules you can use, lifetime-free cards, rewards maths, RuPay on UPI, forex, disputes, and how India compares with the US, UK and EU.',
    category: 'credit-cards',
    type: 'pillar',
    published: '2026-12-11',
    ymyl: true,
  },
  {
    hub: 'careers',
    slug: 'degrees-while-working-india',
    title:
      'Degrees while working in India: every route from IGNOU to IIT, BITS WILP, online MBAs and paid PhDs (2026)',
    description:
      'A complete guide to studying while you keep your job in India: UGC rules on two degrees at once, UGC-DEB recognised online and distance degrees, IGNOU, IIT Madras BS, NPTEL, BITS Pilani WILP, IIT executive M.Tech, online and executive MBAs, Georgia Tech OMSCS, and paid routes such as GATE M.Tech, JRF and PMRF, with costs, time and a decision method.',
    category: 'career-growth',
    type: 'pillar',
    published: '2026-12-11',
    ymyl: true,
  },
  {
    hub: 'business',
    slug: 'gst-for-small-business-india',
    title: 'GST for small businesses and sellers in India: the complete guide',
    description:
      'When GST registration is compulsory, how to register, which rates and invoices apply after GST 2.0, how returns, input tax credit, reverse charge and e-invoicing work, and how India compares with VAT systems abroad.',
    category: 'gst',
    type: 'pillar',
    published: '2026-12-11',
    ymyl: true,
  },
  {
    hub: 'tech',
    slug: 'home-wifi-router-broadband-india-guide',
    title:
      'Home Wi-Fi and broadband in India: picking a plan, a router and a layout that actually covers your home',
    description:
      'A complete guide to fast, reliable home internet in India. It covers fibre, cable and 5G home broadband, what speed you really need, ONTs and ISP routers, Wi-Fi 5, 6, 6E and 7, the 6 GHz band in India, mesh vs extenders vs wired access points, router placement in concrete homes, security settings, CGNAT and static IPs, power cuts, and how to complain when the ISP falls short.',
    category: 'computers-and-home-tech',
    type: 'pillar',
    published: '2026-12-11',
    ymyl: false,
  },
  {
    hub: 'ai',
    slug: 'ai-images-video-voice-guide',
    title: 'AI Images, Video and Voice: The Complete Guide for India',
    description:
      'How AI image, photo, video and voice tools work, which free and paid options exist in India, how to write prompts that work, how to edit photos safely, how to make media accessible, and what the 2026 IT Rules mean for AI-made content.',
    category: 'ai-media',
    type: 'pillar',
    published: '2026-12-11',
    ymyl: false,
  },
  {
    hub: 'gov',
    slug: 'consumer-rights-everyday-law-guide-india',
    title:
      'Consumer rights and everyday law in India: refunds, RERA, ombudsmen, police FIRs, data privacy and free legal aid',
    description:
      'Complete 2026 pillar guide to your legal and consumer rights in India: Consumer Protection Act 2019, e-Jagriti, E-Commerce Amendment Rules 2026, RBI Integrated Ombudsman 2026, RERA, DGCA air passenger rights, BNSS Section 173 FIRs, DPDP Rules 2025, tenancy, wills, and NALSA free legal aid.',
    category: 'consumer-rights',
    type: 'pillar',
    published: '2026-12-11',
    ymyl: true,
  },
  {
    hub: 'learn',
    slug: 'english-tests-compared-ielts-toefl-pte-duolingo',
    title: 'IELTS vs TOEFL vs PTE vs Duolingo: Which English Test Should You Take?',
    description:
      'A complete guide for Indian test takers to the four big English tests: formats, score scales, the 2026 TOEFL changes, which countries and visas accept which test, how to prepare, and how to choose.',
    category: 'english',
    type: 'pillar',
    published: '2026-12-11',
    ymyl: false,
  },
  {
    hub: 'health',
    slug: 'diabetes-prediabetes-india-guide',
    title:
      'Diabetes and prediabetes in India: the complete 2026 guide to tests, prevention, treatment and free care',
    description:
      'Why India has more than 10 crore people with diabetes, how to read your sugar and HbA1c results, what actually prevents type 2 diabetes, how the main medicine classes work, the checks that prevent complications, and where to get free screening and medicines.',
    category: 'conditions-and-prevention',
    type: 'pillar',
    published: '2026-12-11',
    ymyl: true,
  },
  {
    hub: 'family',
    slug: 'family-money-paperwork-india',
    title: 'Family money and paperwork in India: the complete guide (2026)',
    description:
      "One guide to running money as a family in India: own and joint accounts, money in marriage, tax inside a family under the Income-tax Act 2025, women's property rights, children, parents, insurance, nominations, wills and the NRI estate.",
    category: 'family-money-and-paperwork',
    type: 'pillar',
    published: '2026-12-11',
    ymyl: true,
  },
  {
    hub: 'home',
    slug: 'buying-a-home-in-india-guide',
    title: 'Buying a home in India: the complete guide from budget to mutation (2026)',
    description:
      'A step-by-step guide to buying a flat, house or plot in India in 2026: the true cost, home loan limits, RERA checks, title due diligence, TDS, stamp duty, registration, possession and tax under the Income-tax Act 2025.',
    category: 'buying-selling',
    type: 'pillar',
    published: '2026-12-11',
    ymyl: true,
  },
  {
    hub: 'food',
    slug: 'baking-in-indian-kitchens-guide',
    title: 'Baking in Indian Kitchens: Ovens, Flours, Eggless Cakes, Bread and Climate',
    description:
      'A complete guide to baking at home in India: OTG, convection microwave, air fryer and stovetop baking, Indian maida and atta, leavening chemistry, eggless substitutes, bread in hot and humid weather, raw flour safety and a troubleshooting table.',
    category: 'baking',
    type: 'pillar',
    published: '2026-12-11',
    ymyl: false,
  },
  {
    hub: 'travel',
    slug: 'buying-owning-car-india-complete-guide',
    title:
      'Buying and Owning a Car in India (2026): GST 2.0, On-Road Price, Bharat NCAP, BH Series and Resale',
    description:
      'Complete 2026 pillar guide to buying, financing, registering, maintaining and selling a passenger car in India: 18% vs 40% GST 2.0 slabs, 5% EV GST, 1% TCS above Rs 10 lakh, dealer quote audits, Bharat NCAP crash ratings, BH-series tax cycles, E20 petrol compatibility and RVSF scrapping.',
    category: 'cars',
    type: 'pillar',
    published: '2026-12-11',
    ymyl: false,
  },
  {
    hub: 'style',
    slug: 'beauty-labels-ingredients-safety-guide-india',
    title: "Beauty labels, ingredients and safety in India: the complete buyer's reference",
    description:
      'How to read any cosmetic label sold in India: what the Cosmetics Rules, 2020 require, INCI ingredient lists, expiry and batch codes, fragrance and allergens, claims like natural, clean and cruelty-free, influencer ads, fakes and grey imports, patch tests and storage in Indian heat, with India vs EU and US comparisons.',
    category: 'beauty-labels-and-safety',
    type: 'pillar',
    published: '2026-12-11',
    ymyl: true,
  },
  {
    hub: 'leisure',
    slug: 'coin-and-note-collecting-india-guide',
    title:
      'Coin and banknote collecting in India: the complete guide to the law, mint marks, grading, storage and scams',
    description:
      "Everything a new collector in India needs: which old coins and notes you may legally keep, the demonetised note limits, antiquities and treasure trove rules, how to read mint marks, how grading works, how to store coins in humid weather, what things are really worth, and how to avoid the 'old coin for lakhs' scams. With comparisons to the US, UK and EU.",
    category: 'collecting-and-hobbies',
    type: 'pillar',
    published: '2026-12-11',
    ymyl: true,
  },
];

export const TOTAL_PUBLISHED_POSTS: number = Object.values(HUB_STATS).reduce((sum, h) => sum + h.count, 0);
