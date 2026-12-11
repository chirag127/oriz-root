/** The new AI settings page. */
export const AI_SETTINGS_PATH = '/settings/ai/';

/**
 * Inline script for /settings/: old links (`/settings/#ai`) and old OpenRouter returns (`/settings/?code=...`)
 * go to /settings/ai/ and keep the query string. It runs before paint, so nothing flashes.
 */
export const settingsForwardScript = `(()=>{try{var l=location;if(l.hash==='#ai'||new URLSearchParams(l.search).has('code'))l.replace(${JSON.stringify(AI_SETTINGS_PATH)}+l.search)}catch(e){}})()`;

export function SettingsForward() {
  // biome-ignore lint/security/noDangerouslySetInnerHtml: a constant forward script for old #ai and ?code= links
  return <script dangerouslySetInnerHTML={{ __html: settingsForwardScript }} />;
}
