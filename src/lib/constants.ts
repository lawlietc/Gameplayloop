import type { VerificationState } from './types';

export const IMAGE_LIMITS = {
  coverMaxBytes: 300 * 1024,
  nodeMaxBytes: 500 * 1024,
} as const;

export const GAME_ASSETS_PUBLIC_DIR = 'game-assets';

export const LOOP_NODE_DIMENSIONS = {
  width: 224,
  height: 88,
} as const;

export const VERIFICATION_BADGE_STYLES: Record<
  VerificationState,
  { bg: string; border: string; text: string; dot: string }
> = {
  'ai-draft': {
    bg: 'var(--badge-draft-bg)',
    border: 'var(--badge-draft-border)',
    text: 'var(--badge-draft-text)',
    dot: '#f5b942',
  },
  community: {
    bg: 'var(--badge-community-bg)',
    border: 'var(--badge-community-border)',
    text: 'var(--badge-community-text)',
    dot: '#38bdf8',
  },
  verified: {
    bg: 'var(--badge-verified-bg)',
    border: 'var(--badge-verified-border)',
    text: 'var(--badge-verified-text)',
    dot: '#34d399',
  },
};

export function normalizeBasePath(basePath = '/'): string {
  return basePath.endsWith('/') ? basePath : `${basePath}/`;
}
