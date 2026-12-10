import type { Metadata } from 'next';
import { AiSettingsClient } from '@/components/settings/AiSettingsClient';
import { AuthArea } from '@/components/settings/AuthArea';
import { PageIntro } from '@/components/shell/PageIntro';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'AI settings',
  description:
    'Choose which AI services Oriz tools may use, in which order: free keyless services, on-device models and your own API keys.',
  path: '/settings/ai/',
  noindex: true,
});

export default function AiSettingsPage() {
  return (
    <>
      <PageIntro
        title="AI settings"
        lead="Oriz has no AI server. Tools call these services straight from your browser, from the top of the list down. Personal-data features use on-device models only unless you allow more."
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Settings', href: '/settings/' },
          { label: 'AI', href: '/settings/ai/' },
        ]}
      />
      <div className="max-w-3xl">
        <AuthArea>
          <AiSettingsClient />
        </AuthArea>
      </div>
    </>
  );
}
