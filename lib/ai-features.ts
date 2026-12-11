import type { AiFeature } from '@chirag127/ai-settings';

// Every runtime AI feature in the 10 Oriz tool apps, for the "Privacy per feature" list on /settings/.
// The settings page lives on oriz.in and every app shares that origin, so the apps read the choice made here
// from the same localStorage key with privacyFor(settings, id, floor).
//
// Copied from each app's own list. The `id` must be exactly the id the app passes to privacyFor, and the
// `floor` must match the app's floor (the user can only make a feature stricter). Sources:
//   documents  oriz-documents/lib/ai-features.ts      AI_FEATURES
//   images     oriz-images/lib/ai-features.ts         AI_FEATURES
//   text       oriz-text/components/ai/features.ts    TEXT_AI_FEATURES
//   dev-tools  oriz-dev-tools/lib/ai-features.ts      AI_FEATURES
//   money      oriz-money/lib/ai-features.ts          MONEY_AI_FEATURES
//   markets    oriz-markets/lib/ai.ts                 MARKET_AI_FEATURES
//   cards      oriz-cards/lib/ai.ts                   AI_FEATURES
//   learning   oriz-learning/lib/ai.ts                LEARNING_AI_FEATURES
//   design     oriz-design/components/design/tools/BrandKitTool.tsx  BRAND_PALETTE_FEATURE
//   play       oriz-play/lib/ai.ts                    PLAY_AI_FEATURES
// tests/unit/ai-features.test.ts checks this list against those files when the sibling repos are present.

export interface AppAiFeature {
  /** The app id from lib/site.ts APPS. */
  readonly app: string;
  /** The app name shown in the settings panel, from lib/site.ts APPS. */
  readonly appName: string;
  /** The feature id the app uses with privacyFor. */
  readonly id: string;
  /** The label as the app writes it. */
  readonly label: string;
  /** The app's privacy floor. Missing means any service may answer. */
  readonly floor?: AiFeature['floor'];
}

type Row = readonly [id: string, label: string, floor?: AiFeature['floor']];

function group(app: string, appName: string, rows: readonly Row[]): AppAiFeature[] {
  return rows.map(([id, label, floor]) => ({ app, appName, id, label, ...(floor && { floor }) }));
}

/** Every app's AI features, grouped by app in the order of lib/site.ts APPS. */
export const APP_AI_FEATURES: readonly AppAiFeature[] = [
  ...group('documents', 'Documents', [
    ['pdf-summary', 'PDF summary', 'no-log'],
    ['pdf-qa', 'PDF questions and answers', 'no-log'],
    ['invoice-lines', 'Invoice line items from a description', 'no-log'],
    ['invoice-terms', 'Invoice payment terms', 'no-log'],
    ['resume-summary', 'Resume summary', 'no-log'],
    ['resume-rewrite', 'Resume bullet rewrite', 'no-log'],
    ['resume-tailor', 'Resume bullet tailoring', 'no-log'],
    ['cover-letter', 'Cover letter draft', 'no-log'],
  ]),
  ...group('images', 'Images', [
    ['alt-text', 'Alt text for your image (Oriz Images)', 'no-log'],
    ['qr-fill', 'Fill a QR code from a description (Oriz Images)', 'no-log'],
    ['image-prompt', 'Improve an image prompt (Oriz Images)'],
  ]),
  ...group('text', 'Text', [
    ['summarize', 'Summarizer', 'no-log'],
    ['rewrite', 'Rewriter', 'no-log'],
    ['translate', 'Translate', 'no-log'],
    ['continue-writing', 'Writing assistant: continue writing', 'no-log'],
    ['draft', 'Writing assistant: draft from a topic'],
    ['headline', 'Headline ideas'],
    ['names', 'Name generator'],
  ]),
  ...group('dev-tools', 'Developer tools', [
    ['dev-tools.regex-draft', 'Dev Tools: draft a regex from plain words'],
    ['dev-tools.cron-draft', 'Dev Tools: plain words to cron'],
    ['dev-tools.sql-explain', 'Dev Tools: explain a SQL query or database error', 'no-log'],
    ['dev-tools.diagram-draft', 'Dev Tools: describe a Mermaid diagram'],
    ['dev-tools.diagram-fix', 'Dev Tools: fix Mermaid syntax'],
  ]),
  ...group('money', 'Money', [
    ['money-explain', 'Money: explain a calculator result', 'no-log'],
    ['money-wealth-explain', 'Money: explain a wealth projection', 'no-log'],
  ]),
  ...group('markets', 'Markets', [
    ['markets.nifty-signal', 'Markets: Nifty Signal follow-up'],
    ['markets.factsheet', 'Markets: factsheet follow-up', 'no-log'],
    ['markets.glossary', 'Markets: glossary follow-up'],
  ]),
  ...group('cards', 'Cards', [
    ['cards.compare', 'Explain a card comparison'],
    ['cards.pick', 'Explain best-card results for your spend', 'no-log'],
    ['cards.rewards', 'Explain reward math for your spend', 'no-log'],
    ['cards.interest', 'Explain the cost of your card balance', 'no-log'],
    ['cards.statement', 'Suggest categories for statement lines', 'local'],
  ]),
  ...group('learning', 'Learning', [['learning-ai-tutor', 'Learning: AI study helper', 'no-log']]),
  ...group('design', 'Design', [['design-brand-palette', 'Brand kit palette ideas']]),
  ...group('play', 'Play', [
    ['play.story-opening', 'Play: story opening helper'],
    ['play.character-chat', 'Play: AI Character chat', 'no-log'],
  ]),
];

/** The app's label without an app prefix ("Money: ", "Dev Tools: ") or suffix ("(Oriz Images)"). */
export function plainLabel(feature: Pick<AppAiFeature, 'label'>): string {
  const label = feature.label.replace(/\s*\(Oriz [^)]+\)$/, '');
  const prefix = /^(Dev Tools|Money|Markets|Learning|Play): /.exec(label);
  if (!prefix) return label;
  const rest = label.slice(prefix[0].length);
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/**
 * The `features` prop for AiSettingsPanel: one row per feature. The kit panel (0.3.0) groups rows by `app`
 * with one fold and a summary line per app, so each label is the plain feature name ("PDF summary").
 */
export const AI_FEATURES: readonly AiFeature[] = APP_AI_FEATURES.map((f) => ({
  id: f.id,
  label: plainLabel(f),
  app: f.appName,
  ...(f.floor && { floor: f.floor }),
}));
