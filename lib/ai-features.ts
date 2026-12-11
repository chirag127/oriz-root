import type { AiFeature } from '@chirag127/ai-settings';

// Every runtime AI feature in the 10 Oriz tool apps, for the "Privacy per feature" list on /settings/.
// The settings page lives on oriz.in, so one list covers all apps (they share the same localStorage key).
// Ids are `<app id>.<feature>`; apps read the choice with privacyFor(settings, id, floor).
// Floors: features that handle personal data, files or money details never go to services that may log
// prompts ('no-log'); bank statement lines stay on the device ('local').

export interface AppAiFeature extends AiFeature {
  /** The app id from lib/site.ts APPS. */
  readonly app: string;
}

const f = (app: string, name: string, label: string, floor?: AiFeature['floor']): AppAiFeature => ({
  app,
  id: `${app}.${name}`,
  label,
  ...(floor && { floor }),
});

export const AI_FEATURES: readonly AppAiFeature[] = [
  f('documents', 'invoice-draft', 'Documents: draft invoice line items and payment terms', 'no-log'),
  f('documents', 'resume', 'Documents: resume summary and cover letter', 'no-log'),
  f('documents', 'pdf-summary', 'Documents: summarize a PDF and answer questions about it', 'no-log'),
  f('images', 'alt-text', 'Images: shorten alt text for your photo', 'no-log'),
  f('images', 'generate-prompt', 'Images: improve an image prompt'),
  f('images', 'qr-describe', 'Images: describe a QR code design'),
  f('text', 'headline', 'Text: headline ideas'),
  f('text', 'names', 'Text: name ideas'),
  f('text', 'rewrite', 'Text: rewrite your text', 'no-log'),
  f('text', 'summarize', 'Text: summarize your text', 'no-log'),
  f('text', 'translate', 'Text: translate your text', 'no-log'),
  f('dev-tools', 'cron', 'Developer tools: cron from a description'),
  f('dev-tools', 'regex', 'Developer tools: regex from a description'),
  f('dev-tools', 'sql', 'Developer tools: SQL helper'),
  f('dev-tools', 'diagram', 'Developer tools: draft or fix a diagram'),
  f('money', 'explain', 'Money: explain calculator and projection results', 'no-log'),
  f('markets', 'follow-up', 'Markets: follow-up questions on factsheets, glossary and Nifty signal'),
  f('cards', 'explain', 'Cards: explain comparisons, picks, interest and rewards', 'no-log'),
  f('cards', 'statement', 'Cards: categorize bank statement rows', 'local'),
  f('learning', 'tutor', 'Learning: AI tutor'),
  f('design', 'brand-kit', 'Design: brand kit ideas'),
  f('play', 'story-dice', 'Play: story dice'),
  f('play', 'characters', 'Play: talk to characters'),
];
