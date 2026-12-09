// Help centre FAQ content. Answers may contain internal links only (trusted, authored here).
export interface FaqItem {
  readonly q: string;
  readonly a: string;
}

export interface FaqGroup {
  readonly id: string;
  readonly title: string;
  readonly items: readonly FaqItem[];
}

export const FAQ_GROUPS: readonly FaqGroup[] = [
  {
    id: 'basics',
    title: 'Using Oriz',
    items: [
      {
        q: 'Is Oriz free?',
        a: 'Yes. Every tool, guide and dataset is free. Readers can donate on the <a href="/plans/">plans page</a>.',
      },
      {
        q: 'Do the tools send my numbers anywhere?',
        a: 'Most tools run only in your browser. Your inputs stay on your device unless you sign in to sync them. Each tool says so if it sends anything.',
      },
      {
        q: 'Do I need an account?',
        a: 'No. An account only syncs saved items, such as presets, shortlisted cards and favourites, between your devices.',
      },
      {
        q: 'Does Oriz work offline?',
        a: 'Pages you have opened before can load without a connection. You can also install Oriz from your browser menu as an app.',
      },
      { q: 'How do I search the site?', a: 'Use the <a href="/search/">search page</a>. It works in your browser.' },
    ],
  },
  {
    id: 'money',
    title: 'Money, tax and cards',
    items: [
      {
        q: 'Is this financial or tax advice?',
        a: 'No. Results are estimates for learning. Oriz is not a SEBI-registered investment adviser. Read the <a href="/legal/finance-disclaimer/">finance disclaimer</a>.',
      },
      {
        q: 'Where do tax rates and limits come from?',
        a: 'From official sources, such as the Income Tax Department and RBI. Each figure links to its source and date. If we do not know a value, we show it as unknown.',
      },
      {
        q: 'A card detail is wrong. How do I report it?',
        a: 'Email the cards address on the <a href="/contact/">contact page</a> with a link to the bank page that shows the correct detail.',
      },
    ],
  },
  {
    id: 'ai',
    title: 'AI chat',
    items: [
      {
        q: 'How does the AI chat work without a key?',
        a: 'It tries free public AI services first. If they fail, you can add your own key. Your key stays in memory and is gone when you close the tab.',
      },
      {
        q: 'What should I not type into the AI chat?',
        a: 'Do not type personal, financial or health details. Your messages go to third-party AI services that Oriz does not control.',
      },
    ],
  },
  {
    id: 'privacy',
    title: 'Privacy and data',
    items: [
      {
        q: 'How do I change my cookie choice?',
        a: 'Use the Cookie settings button at the bottom of any page. See the <a href="/legal/cookies/">cookie policy</a>.',
      },
      {
        q: 'How do I see or delete my data?',
        a: 'Follow the steps on <a href="/legal/data-rights/">your data rights</a>. You can also delete local data by clearing site data in your browser.',
      },
      {
        q: 'Why might I see ads?',
        a: 'Ads are off today. If we turn them on, you can opt out. See <a href="/legal/disclosures/">disclosures</a>.',
      },
    ],
  },
];
