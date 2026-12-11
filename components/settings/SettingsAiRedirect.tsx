'use client';

import { useEffect } from 'react';

const TARGET = '/settings/';

/** Sends the visitor to /settings/#ai and keeps the query string (an OpenRouter Connect return carries ?code=). */
export function SettingsAiRedirect() {
  useEffect(() => {
    window.location.replace(`${TARGET}${window.location.search}#ai`);
  }, []);
  return (
    <p className="text-sm">
      <a href={`${TARGET}#ai`} className="font-medium underline underline-offset-4 hover:text-primary">
        Open AI settings
      </a>
    </p>
  );
}
