import type { LoopNodeType } from '../../lib/types';

interface NodeRoleIconProps {
  type: LoopNodeType;
  size?: number;
}

export default function NodeRoleIcon({ type, size = 13 }: NodeRoleIconProps) {
  switch (type) {
    case 'action':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="5" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M8 1.5V4M8 12V14.5M1.5 8H4M12 8H14.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="8" cy="8" r="1.4" fill="currentColor" />
        </svg>
      );
    case 'decision':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M8 13.5V8M8 8L3.5 3.5M8 8L12.5 3.5M3.5 3.5H6.5M3.5 3.5V6.5M12.5 3.5H9.5M12.5 3.5V6.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'challenge':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M8 1.8L13.5 4.2V8.2C13.5 11.4 11.1 13.6 8 14.5C4.9 13.6 2.5 11.4 2.5 8.2V4.2L8 1.8Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M8 5.2V8.4M8 10.6V10.9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'reward':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M8 1.8L13.5 6.8L8 14.2L2.5 6.8L8 1.8Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M2.8 6.8H13.2" stroke="currentColor" strokeWidth="1.25" />
        </svg>
      );
    case 'progression':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M3.5 11.5L8 7L12.5 11.5M3.5 7.5L8 3L12.5 7.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'social':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="4" cy="8" r="2.1" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="12" cy="4.2" r="2.1" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="12" cy="11.8" r="2.1" stroke="currentColor" strokeWidth="1.4" />
          <path d="M6 7L10 5.1M6 9L10 10.9" stroke="currentColor" strokeWidth="1.35" />
        </svg>
      );
    case 'trigger':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M9.2 1.8L3.5 9H8L6.8 14.2L12.5 7H8L9.2 1.8Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}
