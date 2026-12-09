import { describe, expect, it } from 'vitest';
import {
  CONTACT_ADDRESSES,
  PRIMARY_NAV,
  buildMailtoDisplay,
  buildMailtoHref,
  isAdsEnabled,
  isNavItemActive,
} from '../../src/lib/site';

describe('site config', () => {
  it('has the six primary nav sections with trailing slashes', () => {
    expect(PRIMARY_NAV.map(i => i.label)).toEqual(['Tools', 'Guides', 'Data', 'Cards', 'AI', 'Plans']);
    for (const item of PRIMARY_NAV) expect(item.href.endsWith('/')).toBe(true);
  });

  it('lists every required contact address on oriz.in', () => {
    const users = CONTACT_ADDRESSES.map(c => c.user);
    expect(users).toEqual(['hello', 'support', 'privacy', 'security', 'legal', 'cards', 'sponsors', 'press']);
    for (const c of CONTACT_ADDRESSES) expect(c.domain).toBe('oriz.in');
  });

  it('keeps the address out of the display text and builds the mailto href', () => {
    expect(buildMailtoDisplay('hello', 'oriz.in')).toBe('hello [at] oriz.in');
    expect(buildMailtoHref('hello', 'oriz.in')).toBe('mailto:hello@oriz.in');
  });

  it('treats ads as off unless the flag is explicitly true', () => {
    expect(isAdsEnabled(undefined)).toBe(false);
    expect(isAdsEnabled('false')).toBe(false);
    expect(isAdsEnabled('')).toBe(false);
    expect(isAdsEnabled('true')).toBe(true);
  });

  it('marks nav items active for nested paths only', () => {
    expect(isNavItemActive('/tools/', '/tools/')).toBe(true);
    expect(isNavItemActive('/tools/tax/gst', '/tools/')).toBe(true);
    expect(isNavItemActive('/toolsx/', '/tools/')).toBe(false);
    expect(isNavItemActive('/tools/', '/')).toBe(false);
    expect(isNavItemActive('/', '/')).toBe(true);
  });
});
