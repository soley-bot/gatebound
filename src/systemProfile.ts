import {
  AI_TOKEN_BUDGET,
  defaultStats,
  systemPersonas,
} from './systemCatalog';
import type {
  BaselineKey,
  PressureLevel,
  Profile,
  ProofStyle,
  Stat,
  SystemPersonaKey,
  SystemProtocol,
} from './system';
import { normalizeGoalsForFocus } from './questMix';

export function normalizeProfile(profile: Partial<Profile>): Profile {
  const rawFocus = profile.focus?.trim();
  const focus = normalizeFocus(rawFocus);
  return {
    name: profile.name?.trim() || 'Unknown User',
    focus,
    goals: normalizeGoalsForFocus(profile.goals, rawFocus ? focus : ''),
    systemPersona: isSystemPersona(profile.systemPersona) ? profile.systemPersona : 'TACTICIAN',
    baseline: isBaseline(profile.baseline) ? profile.baseline : 'beginner',
    pressureLevel: isPressureLevel(profile.pressureLevel) ? profile.pressureLevel : 'standard',
    dailyMinutes: Number.isFinite(profile.dailyMinutes) ? Math.max(15, Math.min(1440, Math.round(profile.dailyMinutes ?? 1440))) : 1440,
    proofStyle: isProofStyle(profile.proofStyle) ? profile.proofStyle : 'mixed',
  };
}

export function createStarterProfile(scanMaterial = ''): Profile {
  const material = scanMaterial.trim();

  return normalizeProfile({
    name: 'Unawakened Candidate',
    focus: material ? summarizeScanMaterialFocus(material) : 'first gate undeclared',
    goals: [],
    systemPersona: 'TACTICIAN',
    baseline: 'beginner',
    pressureLevel: 'standard',
    dailyMinutes: 1440,
    proofStyle: 'mixed',
  });
}

export function createSystemProtocol(profileInput: Partial<Profile> | null, stats: Stat[] = defaultStats): SystemProtocol {
  const profile = normalizeProfile(profileInput ?? {});
  const persona = getSystemPersona(profile.systemPersona);
  const strongest = getStrongestStat(stats);
  const weakest = getWeakestStat(stats);
  const classPrefix: Record<SystemPersonaKey, string> = {
    MONARCH: 'Sovereign',
    TACTICIAN: 'Tactical',
    MENTOR: 'Disciplined',
    RIVAL: 'Relentless',
  };
  const classSuffix = profile.proofStyle === 'photo'
    ? 'Witness'
    : profile.proofStyle === 'timer'
    ? 'Executor'
    : profile.proofStyle === 'note'
    ? 'Scribe'
    : 'Operator';

  return normalizeSystemProtocol({
    version: 1,
    playerClass: `${classPrefix[profile.systemPersona]} ${classSuffix}`,
    currentArc: `${toTitleCase(profile.focus)} Starting Path`,
    hiddenTrial: `Turn ${profile.focus} into proof before difficulty increases.`,
    statDoctrine: `Strongest stat: ${strongest}. Weakest stat: ${weakest}. Stats can change quests, skill cost, and proof needs.`,
    rankPath: ['E: finish daily quests', 'D: complete a weekly boss quest', 'C+: unlock special class trials'],
    questDoctrine: [
      persona.questDirective,
      `Use one 24-hour daily cycle and pressure ${profile.pressureLevel}.`,
      'Create one ordinary Main Gate from the current path; keep completion criteria separate from proof reporting.',
    ],
    rewardDoctrine: [
      'Reward action with proof using XP, stat pressure, title hints, and skill clues.',
      'Early rewards should be frequent; later rank gains require harder trials.',
    ],
    penaltyDoctrine: [
      'Penalties are in-app only: XP loss, stat loss, or streak reset.',
      'Never use shame, money punishment, device locks, unsafe fitness, or medical claims.',
    ],
    proofRules: [
      `Preferred proof: ${profile.proofStyle}.`,
      'Accept proof that reasonably matches the quest, even if imperfect.',
      'Ask for more proof before rejection when effort looks real.',
    ],
    skillTreeFocus: [
      `${strongest} creates advantage.`,
      `${weakest} needs controlled training.`,
      'INT lowers MP cost; AGI lowers cooldown; proof streaks unlock titles.',
    ],
    systemVoice: `${persona.name}: ${persona.chatDirective}`,
    safetyLimits: [
      'Constructive pressure only.',
      'No dangerous, abusive, financial, medical, or coercive instructions.',
      'The deterministic app enforces numeric limits.',
    ],
    tokenBudget: AI_TOKEN_BUDGET,
    updatedAt: Date.now(),
  }, profile, stats);
}

export function normalizeSystemProtocol(
  protocolInput: Partial<SystemProtocol> | undefined,
  profileInput: Partial<Profile> | null = null,
  stats: Stat[] = defaultStats,
): SystemProtocol {
  if (!protocolInput || protocolInput.version !== 1) {
    if (protocolInput === undefined) {
      return createSystemProtocol(profileInput, stats);
    }
  }

  const profile = normalizeProfile(profileInput ?? {});
  const persona = getSystemPersona(profile.systemPersona);
  const fallbackClass = `${persona.name} Operator`;
  const fallbackCurrentArc = `${toTitleCase(profile.focus)} Starting Path`;
  const fallbackHiddenTrial = `Turn ${profile.focus} into proof before difficulty increases.`;
  const protocol = protocolInput ?? {};

  return {
    version: 1,
    playerClass: simplifyProtocolText(clampText(protocol.playerClass, fallbackClass, 48)),
    currentArc: normalizeGeneratedProfileLine(protocol.currentArc, fallbackCurrentArc, 72, isGeneratedStartingPath),
    hiddenTrial: normalizeGeneratedProfileLine(protocol.hiddenTrial, fallbackHiddenTrial, 120, isGeneratedHiddenTrial),
    statDoctrine: simplifyProtocolText(clampText(protocol.statDoctrine, 'Stats alter quests, skills, proof, and penalties.', 180)),
    rankPath: clampStringList(protocol.rankPath, ['E: stabilize', 'D: specialize', 'C+: evolve'], 4, 72).map(simplifyProtocolText),
    questDoctrine: clampStringList(protocol.questDoctrine, [persona.questDirective], 4, 140).map(simplifyProtocolText),
    rewardDoctrine: clampStringList(protocol.rewardDoctrine, ['Reward action with proof using XP, stat pressure, and unlock hints.'], 3, 140).map(simplifyProtocolText),
    penaltyDoctrine: clampStringList(protocol.penaltyDoctrine, ['Use in-app consequences only.'], 3, 140).map(simplifyProtocolText),
    proofRules: clampStringList(protocol.proofRules, [`Preferred proof: ${profile.proofStyle}.`], 4, 120).map(simplifyProtocolText),
    skillTreeFocus: clampStringList(protocol.skillTreeFocus, ['Skills evolve from repeated behavior and stat growth.'], 4, 100).map(simplifyProtocolText),
    systemVoice: simplifyProtocolText(clampText(protocol.systemVoice, `${persona.name}: ${persona.chatDirective}`, 180)),
    safetyLimits: clampStringList(protocol.safetyLimits, ['No dangerous, abusive, financial, medical, or coercive instructions.'], 4, 130),
    tokenBudget: {
      ...AI_TOKEN_BUDGET,
      ...protocol.tokenBudget,
      totalMaxBytes: Math.min(protocol.tokenBudget?.totalMaxBytes ?? AI_TOKEN_BUDGET.totalMaxBytes, AI_TOKEN_BUDGET.totalMaxBytes),
    },
    updatedAt: Number.isFinite(protocol.updatedAt) ? Number(protocol.updatedAt) : Date.now(),
  };
}

function normalizeGeneratedProfileLine(
  input: unknown,
  fallback: string,
  maxLength: number,
  isGeneratedStaleLine: (value: string, fallback: string) => boolean,
) {
  const value = clampText(input, fallback, maxLength);
  const nextValue = isGeneratedStaleLine(value, fallback) ? fallback : value;

  return simplifyProtocolText(clampText(nextValue, fallback, maxLength));
}

function isGeneratedStartingPath(value: string, fallback: string) {
  return value !== fallback && /\bStarting Path$/i.test(value);
}

function isGeneratedHiddenTrial(value: string, fallback: string) {
  return value !== fallback && (
    /^Turn .+ into proof before difficulty increases\.$/i.test(value) ||
    /^Prove .+ with proof\.$/i.test(value)
  );
}

function summarizeScanMaterialFocus(material: string) {
  const firstSignal = material
    .split(/[.\r\n]/)
    .map((line) => line.trim())
    .find(Boolean) ?? material;
  const cleaned = firstSignal
    .replace(/^i\s+(have|am|work|want|need|study|lead|build)\s+/i, '')
    .replace(/^(a|an|the)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean).slice(0, 5).join(' ');

  return clampText(words || 'first gate undeclared', 'first gate undeclared', 48).toLowerCase();
}

function normalizeFocus(focus?: string) {
  if (!focus) return 'first gate undeclared';
  const cleaned = focus.replace(/\s+/g, ' ').trim();
  return /^observe and calibrate$/i.test(cleaned) ? 'first gate undeclared' : cleaned;
}

function simplifyProtocolText(text: string) {
  return text
    .replace(/observe and calibrate/gi, 'build discipline')
    .replace(/\bcalibration\b/gi, 'setup')
    .replace(/\bcalibrating\b/gi, 'learning')
    .replace(/\bcalibrate\b/gi, 'learn')
    .replace(/\bobjective(s?)\b/gi, 'quest$1')
    .replace(/\bartifact(s?)\b/gi, 'proof$1')
    .replace(/\bdirective(s?)\b/gi, 'message$1')
    .replace(/\bevidence\b/gi, 'proof')
    .replace(/\barc\b/gi, 'path')
    .replace(/\boperator(s?)\b/gi, 'user$1');
}

function getSystemPersona(key: SystemPersonaKey) {
  return systemPersonas.find((persona) => persona.key === key) ?? systemPersonas[1];
}

function getStrongestStat(stats: Stat[]) {
  return [...stats].sort((a, b) => b.value - a.value)[0]?.key ?? 'INT';
}

function getWeakestStat(stats: Stat[]) {
  return [...stats].sort((a, b) => a.value - b.value)[0]?.key ?? 'SNS';
}

function isSystemPersona(value: unknown): value is SystemPersonaKey {
  return typeof value === 'string' && systemPersonas.some((persona) => persona.key === value);
}

function isBaseline(value: unknown): value is BaselineKey {
  return value === 'beginner' || value === 'intermediate' || value === 'advanced';
}

function isPressureLevel(value: unknown): value is PressureLevel {
  return value === 'low' || value === 'standard' || value === 'hard';
}

function isProofStyle(value: unknown): value is ProofStyle {
  return value === 'note' || value === 'photo' || value === 'timer' || value === 'mixed';
}

function clampText(value: unknown, fallback: string, maxLength: number) {
  const text = typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
  return text.length <= maxLength ? text : `${text.slice(0, Math.max(0, maxLength - 3)).trim()}...`;
}

function clampStringList(value: unknown, fallback: string[], maxItems: number, maxLength: number) {
  const source = Array.isArray(value) && value.length > 0 ? value : fallback;
  return source
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, maxItems)
    .map((item) => clampText(item, '', maxLength));
}

function toTitleCase(value: string) {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6)
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`)
    .join(' ');
}
