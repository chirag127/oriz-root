import type { Metadata } from 'next';
import { AiSettingsClient } from '@/components/settings/AiSettingsClient';
import { AuthArea } from '@/components/settings/AuthArea';
import { PageIntro } from '@/components/shell/PageIntro';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'AI settings',
  description:
    'Choose the AI services every Oriz app may use, their order, your own keys and privacy per feature.',
  path: '/settings/ai/',
  noindex: true,
});

/** The AI settings page. Also the OpenRouter Connect return address (PKCE, `?code=`). */
export default function AiSettingsPage() {
  return (
    <>
      <PageIntro
        title="AI settings"
        lead="Oriz has no AI server. Tools call these services straight from your browser, top of the list first. Features with personal data, files or money details skip services that may log prompts."
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Settings', href: '/settings/' },
          { label: 'AI settings', href: '/settings/ai/' },
        ]}
      />
      <AuthArea>
        <div className="max-w-3xl">
          <AiSettingsClient />
        </div>
      </AuthArea>
    </>
  );
}
