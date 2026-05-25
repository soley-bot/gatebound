import type { ShareCardKind } from '../../shareCard';
import { ClassPathEmblem, SystemSigil, TitleBadge, type SystemSigilVariant } from '../system-assets';

type Props = {
  kind: ShareCardKind;
  titleLine: string;
  size?: number;
};

export function ShareCardMomentMark({ kind, titleLine, size = 88 }: Props) {
  if (kind === 'title_unlocked') {
    return <TitleBadge code={buildTitleCode(titleLine)} label="TITLE UNLOCK" accent="violet" size={size} />;
  }

  if (kind === 'level_up') {
    return <ClassPathEmblem revealed label="LV UP" size={size} />;
  }

  if (kind === 'boss_clear') {
    return <SystemSigil variant="body" size={size} label="BOSS CLEAR" />;
  }

  return <SystemSigil variant={getSigilVariant(kind)} size={size} label={getSigilLabel(kind)} />;
}

function buildTitleCode(titleLine: string) {
  const words = titleLine
    .replace(/[^a-z0-9 ]/gi, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return 'SYS';
  return words.slice(0, 3).map((word) => word[0]).join('').toUpperCase();
}

function getSigilVariant(kind: ShareCardKind): SystemSigilVariant {
  if (kind === 'proof_streak') return 'social';
  if (kind === 'daily_clear') return 'focus';
  return 'neutral';
}

function getSigilLabel(kind: ShareCardKind) {
  if (kind === 'proof_streak') return 'PROOF';
  if (kind === 'daily_clear') return 'CLEAR';
  return 'SYSTEM';
}
