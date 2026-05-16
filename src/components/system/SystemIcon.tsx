import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

import type { GameState, TabKey } from '../../system';

export type SystemIconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export const navIcons: Record<TabKey, SystemIconName> = {
  Status: 'view-dashboard-outline',
  Quests: 'format-list-checks',
  Skills: 'star-four-points-outline',
  Chat: 'message-text-outline',
  Log: 'clock-outline',
  Settings: 'cog-outline',
};

const coreSkillIcons: Record<string, SystemIconName> = {
  REROLL: 'autorenew',
  SHIELD: 'shield-outline',
  OVERDRIVE: 'lightning-bolt-outline',
  TIME_EXTEND: 'timer-sand',
  BREAKDOWN: 'auto-fix',
};

const coreTitleIcons: Record<string, SystemIconName> = {
  THE_PERSISTENT: 'calendar-check',
  IRON_WILL: 'shield-check-outline',
  NIGHT_HUNTER: 'weather-night',
  PROOF_BEARER: 'file-check-outline',
};

export function SystemIcon({
  name,
  color = '#C8F2FF',
  size = 20,
}: {
  name: SystemIconName;
  color?: string;
  size?: number;
}) {
  return <MaterialCommunityIcons name={name} size={size} color={color} />;
}

export function getTitleIconName(title: GameState['titles'][number]): SystemIconName {
  const name = `${title.key} ${title.name}`.toUpperCase();
  if (coreTitleIcons[title.key]) return coreTitleIcons[title.key];
  if (name.includes('EVIDENCE') || name.includes('PROOF') || name.includes('TRACE') || name.includes('SIGNAL')) {
    return 'radar';
  }
  if (name.includes('CYCLE') || name.includes('DAWN') || name.includes('FOUNDATION')) {
    return 'orbit';
  }
  if (name.includes('FALLEN') || name.includes('FAULT') || name.includes('BROKEN')) {
    return 'alert-decagram-outline';
  }
  return 'diamond-stone';
}

export function getSkillIconName(skill: GameState['skills'][number]): SystemIconName {
  const name = `${skill.key} ${skill.name}`.toUpperCase();
  if (coreSkillIcons[skill.key]) return coreSkillIcons[skill.key];
  if (name.includes('ARTIFACT') || name.includes('PROOF')) return 'file-eye-outline';
  if (name.includes('TRACE') || name.includes('MEMORY')) return 'memory';
  if (name.includes('SIGNAL') || name.includes('THREAD')) return 'radar';
  if (name.includes('STAT') || name.includes('ECHO')) return 'chart-timeline-variant';
  if (name.includes('ARC') || name.includes('COMPASS')) return 'compass-outline';
  if (name.includes('INSTINCT')) return 'creation-outline';
  return 'star-four-points-outline';
}
