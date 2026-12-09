import { describe, expect, it } from 'vitest';
import { buildDonationOptions, buildUpiUri } from '../../src/lib/donations';

describe('donation options', () => {
  it('hides every option when no env value is set', () => {
    expect(buildDonationOptions({})).toEqual([]);
    expect(buildDonationOptions({ kofiUrl: '  ', razorpayLink: '' })).toEqual([]);
  });

  it('shows only configured options and drops non-https links', () => {
    const options = buildDonationOptions({
      githubSponsorsOrg: 'oriz-co',
      githubSponsorsPersonal: 'chirag127',
      kofiUrl: 'https://ko-fi.com/example',
      buyMeACoffeeUrl: 'http://insecure.example',
      razorpayLink: 'javascript:alert(1)',
    });
    expect(options.map(o => o.id)).toEqual(['github-org', 'github-personal', 'kofi']);
    expect(options[0]?.href).toBe('https://github.com/sponsors/oriz-co');
  });

  it('builds a UPI deep link', () => {
    expect(buildUpiUri('oriz@bank', 'Oriz')).toBe('upi://pay?pa=oriz%40bank&pn=Oriz&cu=INR');
  });
});
