import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AI_FEATURES, APP_AI_FEATURES, plainLabel } from '@/lib/ai-features';
import { APPS } from '@/lib/site';

// Each app's own AI feature list (the file that passes the ids to privacyFor).
const SOURCES: Readonly<Record<string, string>> = {
  documents: 'oriz-documents/lib/ai-features.ts',
  images: 'oriz-images/lib/ai-features.ts',
  text: 'oriz-text/components/ai/features.ts',
  'dev-tools': 'oriz-dev-tools/lib/ai-features.ts',
  money: 'oriz-money/lib/ai-features.ts',
  markets: 'oriz-markets/lib/ai.ts',
  cards: 'oriz-cards/lib/ai.ts',
  learning: 'oriz-learning/lib/ai.ts',
  design: 'oriz-design/components/design/tools/BrandKitTool.tsx',
  play: 'oriz-play/lib/ai.ts',
};

const SIBLINGS = resolve(process.cwd(), '..');
const siblingsPresent = Object.values(SOURCES).every((file) => existsSync(resolve(SIBLINGS, file)));

/** Feature ids and same-line floors declared in an app source file. */
function declared(file: string): Map<string, string | undefined> {
  const code = readFileSync(resolve(SIBLINGS, file), 'utf8');
  const out = new Map<string, string | undefined>();
  for (const m of code.matchAll(/\bid: '([a-z0-9.-]+)'[^\n}]*?(?:floor: '([a-z-]+)')?/g)) {
    if (m[1]) out.set(m[1], m[2]);
  }
  // Learning keeps its id and floor in constants.
  const id = /_TUTOR_FEATURE = '([a-z0-9.-]+)'/.exec(code)?.[1];
  const floor = /_TUTOR_FLOOR: Privacy = '([a-z-]+)'/.exec(code)?.[1];
  if (id) out.set(id, floor);
  return out;
}

describe('AI features on /settings/', () => {
  it('covers every app that has AI features, in the APPS order', () => {
    const apps = [...new Set(APP_AI_FEATURES.map((f) => f.app))];
    expect(apps).toEqual(APPS.map((a) => a.id));
    for (const f of APP_AI_FEATURES) {
      expect(f.appName).toBe(APPS.find((a) => a.id === f.app)?.name);
    }
  });

  it('passes the features grouped by app, in the APPS order', () => {
    const apps = [...new Set(AI_FEATURES.map((f) => f.app))];
    expect(apps).toEqual(APPS.map((a) => a.name));
  });

  it('has unique ids and passes one row per feature to the panel', () => {
    const ids = APP_AI_FEATURES.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(AI_FEATURES.map((f) => f.id)).toEqual(ids);
    for (const [i, f] of AI_FEATURES.entries()) {
      const src = APP_AI_FEATURES[i];
      expect(f.app).toBe(src?.appName);
      expect(f.label).toBe(src ? plainLabel(src) : undefined);
      expect(f.label.startsWith(`${src?.appName}: `)).toBe(false);
      expect(f.floor).toBe(src?.floor);
    }
  });

  it('keeps the strict floors for personal data and statements', () => {
    const floor = (id: string) => APP_AI_FEATURES.find((f) => f.id === id)?.floor;
    expect(floor('cards.statement')).toBe('local');
    expect(floor('resume-summary')).toBe('no-log');
    expect(floor('money-explain')).toBe('no-log');
    expect(floor('learning-ai-tutor')).toBe('no-log');
    expect(floor('play.character-chat')).toBe('no-log');
  });

  it('strips app prefixes and suffixes from labels', () => {
    expect(plainLabel({ label: 'Money: explain a calculator result' })).toBe('Explain a calculator result');
    expect(plainLabel({ label: 'Alt text for your image (Oriz Images)' })).toBe('Alt text for your image');
    expect(plainLabel({ label: 'PDF summary' })).toBe('PDF summary');
  });

  it.skipIf(!siblingsPresent)('matches the ids and floors each app declares', () => {
    for (const [app, file] of Object.entries(SOURCES)) {
      const source = declared(file);
      const ours = APP_AI_FEATURES.filter((f) => f.app === app);
      expect([...source.keys()].sort(), app).toEqual(ours.map((f) => f.id).sort());
      for (const f of ours) {
        const theirs = source.get(f.id);
        if (theirs !== undefined) expect(f.floor, `${app} ${f.id}`).toBe(theirs);
      }
    }
  });
});
