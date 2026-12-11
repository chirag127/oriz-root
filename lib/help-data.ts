export interface FaqEntry {
  readonly q: string;
  readonly a: string;
  readonly link?: { readonly label: string; readonly href: string };
}

export interface FaqGroup {
  readonly id: string;
  readonly title: string;
  readonly items: readonly FaqEntry[];
}

export const FAQ_GROUPS: readonly FaqGroup[] = [
  {
    id: 'basics',
    title: 'Using Oriz',
    items: [
      {
        q: 'Is Oriz free?',
        a: 'Yes. Every tool, guide hub and open dataset is free with no paywall. Voluntary support options live on the support page.',
        link: { label: 'Support Oriz', href: '/support/' },
      },
      {
        q: 'Do the tools upload my files or numbers?',
        a: 'No. Calculators, PDF tools, image tools, converters and checks run directly in your browser. Your files stay on your device unless you explicitly use an optional cloud AI provider or sign in to sync settings.',
      },
      {
        q: 'Do I need an account?',
        a: 'No. Accounts are completely optional and exist only to sync your AI settings, presets and saved items across your devices.',
        link: { label: 'Account settings', href: '/settings/' },
      },
      {
        q: 'How do I search across Oriz?',
        a: 'Press Ctrl+K (or Cmd+K on Mac) or use the search button in the header. Search runs locally in your browser via Pagefind.',
      },
    ],
  },
  {
    id: 'ai',
    title: 'AI settings and privacy',
    items: [
      {
        q: 'Where is the AI chat or AI settings?',
        a: 'Oriz has no standalone AI app. Optional AI helpers live inside individual tools, and one shared settings page controls every app on oriz.in.',
        link: { label: 'Open AI settings', href: '/settings/ai/' },
      },
      {
        q: 'How does Oriz run AI without a server of its own?',
        a: 'All AI calls go straight from your browser. You can order free keyless providers, on-device models (Chrome built-in AI, WebLLM, transformers.js), and your own API keys (Gemini, OpenRouter, Groq, Cohere, Anthropic or any OpenAI-compatible URL).',
      },
      {
        q: 'Where are my API keys stored?',
        a: 'Keys are saved in your browser and sent only to the provider you chose. If you sign in, your settings, including your keys, sync to your own private Firestore document.',
      },
      {
        q: 'What should I avoid sending to cloud AI tiers?',
        a: 'Do not send PAN, Aadhaar, bank account numbers, tax filings or medical records to third-party keyless AI services. Use on-device tiers for personal documents.',
      },
    ],
  },
  {
    id: 'money',
    title: 'Money, tax, health and cards',
    items: [
      {
        q: 'Is Oriz financial, tax, legal or medical advice?',
        a: 'No. All calculators, guides and datasets are for learning and estimation only. Oriz is not a SEBI-registered investment adviser, CA, lawyer or doctor.',
        link: { label: 'Read disclaimers', href: '/legal/' },
      },
      {
        q: 'Where do tax rates, RBI rates and card rules come from?',
        a: 'From primary official sources such as the Income-tax Act 2025, RBI, SEBI and bank MITC pages. Every dataset and YMYL guide lists its sources and last-checked date.',
      },
    ],
  },
  {
    id: 'privacy',
    title: 'Privacy, cookies and ads',
    items: [
      {
        q: 'How do I change my privacy or ad preferences?',
        a: 'Open Settings or select Privacy choices in the footer to change analytics consent or turn off ads on this device.',
        link: { label: 'Privacy policy', href: '/privacy/' },
      },
      {
        q: 'How do I request deletion of synced account data under the DPDP Act?',
        a: 'Follow the steps on the data rights page or email privacy@oriz.in from the address linked to your account.',
        link: { label: 'Your data rights', href: '/legal/data-rights/' },
      },
    ],
  },
];

export interface GlossaryTerm {
  readonly term: string;
  readonly id: string;
  readonly def: string;
}

export const GLOSSARY_TERMS: readonly GlossaryTerm[] = [
  {
    term: 'AIS',
    id: 'ais',
    def: 'Annual Information Statement. A record from the Income Tax Department of income and financial transactions linked to your PAN.',
  },
  {
    term: 'BYOK',
    id: 'byok',
    def: 'Bring your own key. Paste your own AI provider API key so browser tools call that provider directly from your device.',
  },
  {
    term: 'CAGR',
    id: 'cagr',
    def: 'Compound annual growth rate. The steady yearly rate that turns a starting value into an ending value.',
  },
  {
    term: 'DPDP Act',
    id: 'dpdp',
    def: 'Digital Personal Data Protection Act, 2023. The Indian law governing collection, consent and deletion of personal data.',
  },
  {
    term: 'EMI',
    id: 'emi',
    def: 'Equated monthly instalment. The fixed monthly payment that repays a loan with interest.',
  },
  {
    term: 'Form 16',
    id: 'form-16',
    def: 'A certificate from an employer showing salary paid and tax deducted at source.',
  },
  {
    term: 'GST',
    id: 'gst',
    def: 'Goods and Services Tax charged on the supply of goods and services in India.',
  },
  {
    term: 'GSTIN',
    id: 'gstin',
    def: 'The 15-character Goods and Services Tax Identification Number issued to a registered business.',
  },
  {
    term: 'HRA',
    id: 'hra',
    def: 'House rent allowance. Part of salary paid for rent that may be partly exempt under the old tax regime.',
  },
  {
    term: 'IFSC',
    id: 'ifsc',
    def: 'Indian Financial System Code. The 11-character code that identifies a specific bank branch for NEFT, RTGS and IMPS.',
  },
  {
    term: 'ITR',
    id: 'itr',
    def: 'Income tax return. The annual filing reporting income, deductions and tax paid.',
  },
  {
    term: 'PAN',
    id: 'pan',
    def: 'Permanent Account Number. The 10-character tax identifier issued by the Income Tax Department.',
  },
  {
    term: 'PWA',
    id: 'pwa',
    def: 'Progressive web app. A website that can be installed from a browser and run like an app.',
  },
  {
    term: 'SIP',
    id: 'sip',
    def: 'Systematic investment plan. Investing a fixed amount on a regular schedule, commonly into a mutual fund.',
  },
  {
    term: 'Tax Year',
    id: 'tax-year',
    def: 'Under the Income-tax Act 2025 (effective 1 April 2026), the 12-month financial year in which income is earned and assessed, replacing the separate FY and AY labels.',
  },
  {
    term: 'TDS',
    id: 'tds',
    def: 'Tax deducted at source. Tax withheld by the payer before the remaining amount is paid to you.',
  },
  {
    term: 'UPI',
    id: 'upi',
    def: 'Unified Payments Interface. The instant bank-to-bank payment rail operated by NPCI.',
  },
  {
    term: 'YMYL',
    id: 'ymyl',
    def: 'Your Money or Your Life. Topics such as tax, investing, banking, law and health that require primary sources, last-checked dates and clear disclaimers.',
  },
];
