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
  unverified: {
    bg: 'var(--badge-draft-bg)',
    border: 'var(--badge-draft-border)',
    text: 'var(--badge-draft-text)',
    dot: '#f5b942',
  },
  verified: {
    bg: 'var(--badge-verified-bg)',
    border: 'var(--badge-verified-border)',
    text: 'var(--badge-verified-text)',
    dot: '#34d399',
  },
};

export const AUTHORSHIP_BADGE_STYLE = {
  bg: 'var(--badge-authorship-bg)',
  border: 'var(--badge-authorship-border)',
  text: 'var(--badge-authorship-text)',
} as const;

export const REPO_BASE_URL = 'https://github.com/lawlietc/Gameplayloop';

export function isGitHubUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'github.com' || parsed.hostname === 'www.github.com')
    );
  } catch {
    return false;
  }
}

export function buildRepoGameEditUrl(gameId: string): string {
  return `${REPO_BASE_URL}/blob/main/content/games/${gameId}/data.json`;
}

export function normalizeBasePath(basePath = '/'): string {
  return basePath.endsWith('/') ? basePath : `${basePath}/`;
}
