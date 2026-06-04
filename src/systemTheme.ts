import type { SystemPersonaKey } from './systemTypes';

const readableText = '#F8FAFC';
const readableTextMuted = 'rgba(226, 232, 240, 0.7)';

export type SystemTheme = {
  key: SystemPersonaKey;
  alignment: string;
  label: string;
  motif: 'crown' | 'matrix' | 'anchor' | 'duel';
  frame: 'decree' | 'grid' | 'guide' | 'clash';
  headerIcon: 'crown-outline' | 'radar' | 'compass-outline' | 'target';
  surfaceNoun: string;
  statusLabel: string;
  questLabel: string;
  controlLabel: string;
  panelRadius: number;
  panelInset: number;
  cornerSize: number;
  cornerWeight: number;
  scanDuration: number;
  accent: string;
  accentSoft: string;
  accentDim: string;
  accentGlow: string;
  accentText: string;
  secondary: string;
  secondarySoft: string;
  danger: string;
  panel: string;
  panelStrong: string;
  surface: string;
  surfaceStrong: string;
  text: string;
  textMuted: string;
  appGradient: [string, string, string];
  backgroundGradient: [string, string, string];
  halo: string;
  beam: string;
  beamCore: string;
  node: string;
  floor: string;
  floorStrong: string;
  scan: string;
  shadow: string;
};

export const systemThemes: Record<SystemPersonaKey, SystemTheme> = {
  MONARCH: {
    key: 'MONARCH',
    alignment: 'Sovereign',
    label: 'SOVEREIGN ALIGNMENT',
    motif: 'crown',
    frame: 'decree',
    headerIcon: 'crown-outline',
    surfaceNoun: 'Domain',
    statusLabel: 'DOMAIN / STATUS',
    questLabel: 'ROYAL / DECREE / LOG',
    controlLabel: 'DECREE / CONTROL',
    panelRadius: 2,
    panelInset: 6,
    cornerSize: 15,
    cornerWeight: 3,
    scanDuration: 6200,
    accent: '#F8D36B',
    accentSoft: 'rgba(248, 211, 107, 0.18)',
    accentDim: 'rgba(248, 211, 107, 0.08)',
    accentGlow: 'rgba(248, 211, 107, 0.58)',
    accentText: '#1F1500',
    secondary: '#9EE7FF',
    secondarySoft: 'rgba(158, 231, 255, 0.18)',
    danger: '#FF6B7A',
    panel: 'rgba(31, 20, 6, 0.82)',
    panelStrong: 'rgba(66, 44, 10, 0.9)',
    surface: 'rgba(10, 14, 22, 0.74)',
    surfaceStrong: 'rgba(26, 19, 7, 0.92)',
    text: readableText,
    textMuted: readableTextMuted,
    appGradient: ['#070403', '#1B1205', '#05070C'],
    backgroundGradient: ['rgba(7, 4, 3, 0.2)', 'rgba(248, 211, 107, 0.15)', 'rgba(5, 7, 12, 0.26)'],
    halo: 'rgba(248, 211, 107, 0.1)',
    beam: 'rgba(248, 211, 107, 0.18)',
    beamCore: 'rgba(255, 247, 209, 0.58)',
    node: 'rgba(255, 244, 180, 0.9)',
    floor: 'rgba(248, 211, 107, 0.5)',
    floorStrong: 'rgba(255, 238, 170, 0.68)',
    scan: 'rgba(248, 211, 107, 0.08)',
    shadow: '#F8D36B',
  },
  TACTICIAN: {
    key: 'TACTICIAN',
    alignment: 'Tactical',
    label: 'TACTICAL ALIGNMENT',
    motif: 'matrix',
    frame: 'grid',
    headerIcon: 'radar',
    surfaceNoun: 'Operation',
    statusLabel: 'STATUS / WINDOW',
    questLabel: 'DAILY / QUEST / LOG',
    controlLabel: 'DAILY / CONTROL',
    panelRadius: 0,
    panelInset: 0,
    cornerSize: 11,
    cornerWeight: 2,
    scanDuration: 5200,
    accent: '#38BDF8',
    accentSoft: 'rgba(56, 189, 248, 0.18)',
    accentDim: 'rgba(56, 189, 248, 0.08)',
    accentGlow: 'rgba(107, 219, 255, 0.58)',
    accentText: '#082F49',
    secondary: '#A78BFA',
    secondarySoft: 'rgba(167, 139, 250, 0.16)',
    danger: '#FF5C72',
    panel: 'rgba(7, 24, 48, 0.84)',
    panelStrong: 'rgba(8, 47, 73, 0.9)',
    surface: 'rgba(2, 6, 23, 0.72)',
    surfaceStrong: 'rgba(3, 12, 31, 0.92)',
    text: readableText,
    textMuted: readableTextMuted,
    appGradient: ['#01030A', '#061A34', '#020714'],
    backgroundGradient: ['rgba(2, 8, 23, 0.1)', 'rgba(14, 165, 233, 0.18)', 'rgba(2, 6, 23, 0.24)'],
    halo: 'rgba(14, 165, 233, 0.09)',
    beam: 'rgba(125, 211, 252, 0.16)',
    beamCore: 'rgba(191, 246, 255, 0.55)',
    node: 'rgba(224, 242, 254, 0.86)',
    floor: 'rgba(96, 165, 250, 0.5)',
    floorStrong: 'rgba(125, 211, 252, 0.66)',
    scan: 'rgba(56, 189, 248, 0.05)',
    shadow: '#6BDBFF',
  },
  MENTOR: {
    key: 'MENTOR',
    alignment: 'Anchor',
    label: 'ANCHOR ALIGNMENT',
    motif: 'anchor',
    frame: 'guide',
    headerIcon: 'compass-outline',
    surfaceNoun: 'Practice',
    statusLabel: 'ANCHOR / STATUS',
    questLabel: 'PRACTICE / QUEST / LOG',
    controlLabel: 'GUIDANCE / CONTROL',
    panelRadius: 8,
    panelInset: 4,
    cornerSize: 9,
    cornerWeight: 2,
    scanDuration: 7600,
    accent: '#5BFFA0',
    accentSoft: 'rgba(91, 255, 160, 0.16)',
    accentDim: 'rgba(91, 255, 160, 0.07)',
    accentGlow: 'rgba(91, 255, 160, 0.5)',
    accentText: '#052E16',
    secondary: '#C8F2FF',
    secondarySoft: 'rgba(200, 242, 255, 0.14)',
    danger: '#FF7A7A',
    panel: 'rgba(4, 35, 24, 0.82)',
    panelStrong: 'rgba(12, 76, 47, 0.88)',
    surface: 'rgba(3, 18, 18, 0.72)',
    surfaceStrong: 'rgba(5, 31, 25, 0.92)',
    text: readableText,
    textMuted: readableTextMuted,
    appGradient: ['#010604', '#05251C', '#020D11'],
    backgroundGradient: ['rgba(1, 6, 4, 0.14)', 'rgba(91, 255, 160, 0.14)', 'rgba(2, 13, 17, 0.25)'],
    halo: 'rgba(91, 255, 160, 0.08)',
    beam: 'rgba(94, 234, 212, 0.15)',
    beamCore: 'rgba(209, 250, 229, 0.54)',
    node: 'rgba(187, 247, 208, 0.88)',
    floor: 'rgba(74, 222, 128, 0.46)',
    floorStrong: 'rgba(134, 239, 172, 0.64)',
    scan: 'rgba(91, 255, 160, 0.05)',
    shadow: '#5BFFA0',
  },
  RIVAL: {
    key: 'RIVAL',
    alignment: 'Relentless',
    label: 'RELENTLESS ALIGNMENT',
    motif: 'duel',
    frame: 'clash',
    headerIcon: 'target',
    surfaceNoun: 'Challenge',
    statusLabel: 'DUEL / STATUS',
    questLabel: 'CHALLENGE / QUEST / LOG',
    controlLabel: 'PRESSURE / CONTROL',
    panelRadius: 0,
    panelInset: 0,
    cornerSize: 13,
    cornerWeight: 3,
    scanDuration: 3600,
    accent: '#FF5C72',
    accentSoft: 'rgba(255, 92, 114, 0.17)',
    accentDim: 'rgba(255, 92, 114, 0.08)',
    accentGlow: 'rgba(255, 92, 114, 0.55)',
    accentText: '#3B0710',
    secondary: '#FBBF24',
    secondarySoft: 'rgba(251, 191, 36, 0.14)',
    danger: '#FF334B',
    panel: 'rgba(43, 10, 20, 0.84)',
    panelStrong: 'rgba(88, 20, 35, 0.9)',
    surface: 'rgba(20, 8, 20, 0.74)',
    surfaceStrong: 'rgba(45, 12, 24, 0.92)',
    text: readableText,
    textMuted: readableTextMuted,
    appGradient: ['#080205', '#2A0711', '#07040D'],
    backgroundGradient: ['rgba(8, 2, 5, 0.16)', 'rgba(255, 92, 114, 0.15)', 'rgba(7, 4, 13, 0.25)'],
    halo: 'rgba(255, 92, 114, 0.09)',
    beam: 'rgba(251, 113, 133, 0.16)',
    beamCore: 'rgba(255, 228, 230, 0.55)',
    node: 'rgba(254, 202, 202, 0.88)',
    floor: 'rgba(251, 113, 133, 0.5)',
    floorStrong: 'rgba(251, 191, 36, 0.58)',
    scan: 'rgba(255, 92, 114, 0.05)',
    shadow: '#FF5C72',
  },
};

export function getSystemTheme(key: SystemPersonaKey | null | undefined): SystemTheme {
  return key ? systemThemes[key] ?? systemThemes.TACTICIAN : systemThemes.TACTICIAN;
}
