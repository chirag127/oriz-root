// Plain-language status text for the chat. Shown as icon + bold label + text, never colour alone.

import type { ChainState } from './chain';

export type UiState = ChainState | { readonly kind: 'ready' };
export type Tone = 'neutral' | 'success' | 'warning' | 'error';

export interface StatusView {
  readonly tone: Tone;
  readonly label: string;
  readonly text: string;
}

function withModel(label: string, model: string | undefined): string {
  return model ? `${label}, ${model}` : label;
}

export function describeState(state: UiState): StatusView {
  switch (state.kind) {
    case 'ready':
      return { tone: 'neutral', label: 'Ready', text: 'Type a question and press Send.' };
    case 'trying':
      return { tone: 'neutral', label: 'Connecting', text: `Connecting to ${state.label} ...` };
    case 'answering':
      return { tone: 'neutral', label: 'Answering', text: `${withModel(state.label, state.model)} is answering ...` };
    case 'skipped':
      return { tone: 'neutral', label: 'Skipped', text: `${state.label} skipped (${state.reason}).` };
    case 'fallback':
      return {
        tone: 'warning',
        label: 'Trying the next option',
        text: state.next
          ? `${state.label} is unavailable (${state.reason}). Trying ${state.next} ...`
          : `${state.label} is unavailable (${state.reason}).`,
      };
    case 'needs-action':
      return {
        tone: 'warning',
        label: state.action === 'signin' ? 'Sign-in needed' : 'No key',
        text:
          state.action === 'signin'
            ? `${state.label} needs you to sign in. Trying the next option ...`
            : `No key added for ${state.label}. Skipping it.`,
      };
    case 'done':
      return { tone: 'success', label: 'Answered', text: `Answered by ${withModel(state.label, state.model)}.` };
    case 'cut-off':
      return {
        tone: 'error',
        label: 'Cut off',
        text: `${state.label} stopped in the middle (${state.reason}). The partial answer is kept. Press Retry to ask again.`,
      };
    case 'stopped':
      return { tone: 'neutral', label: 'Stopped', text: 'You stopped the answer.' };
    case 'failed': {
      if (state.offline) {
        return { tone: 'error', label: 'Offline', text: 'You are offline. Connect to the internet and press Retry.' };
      }
      const hints: string[] = [];
      if (state.needs.includes('signin')) hints.push('continue with Puter');
      if (state.needs.includes('key')) hints.push('add your own key');
      const next = hints.length > 0 ? ` You can ${hints.join(' or ')}, then press Retry.` : ' Press Retry in a minute.';
      return { tone: 'error', label: 'All free options failed', text: `No provider could answer right now.${next}` };
    }
  }
}
