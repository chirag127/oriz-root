import type { Metadata } from 'next';
import { SettingsAiRedirect } from '@/components/settings/SettingsAiRedirect';
import { PageIntro } from '@/components/shell/PageIntro';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'AI settings',
  description: 'AI settings moved to the Oriz settings page.',
  path: '/settings/ai/',
  noindex: true,
});

/** Old address. AI settings now live on /settings/ (the AI section). Keeps old links and OpenRouter returns working. */
export default function AiSettingsPage() {
  return (
    <>
      <PageIntro
        title="AI settings moved"
        lead="AI settings are now part of the main settings page."
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Settings', href: '/settings/' },
        ]}
      />
      <SettingsAiRedirect />
    </>
  );
}
