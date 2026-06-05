import type {
  LocalQuestArcPlan,
  LocalQuestFailureEvent,
  LocalQuestMemory,
  LocalStatKey,
} from './localQuestTypes';

type ArcDefinition = {
  key: string;
  name: string;
  preferredTags: string[];
  reason: string;
  verifySignal: string;
  titleSignal: string;
};

const EARLY_ARCS: ArcDefinition[] = [
  {
    key: 'awakening-gate',
    name: 'Awakening Gate',
    preferredTags: ['intro', 'proof', 'start', 'care'],
    reason: 'First-week arc keeps the loop simple: action, proof, reset.',
    verifySignal: 'Keep proof simple enough to submit today.',
    titleSignal: 'Awakening',
  },
  {
    key: 'stabilization-gate',
    name: 'Stabilization Gate',
    preferredTags: ['consistency', 'planning', 'proof', 'recovery'],
    reason: 'Second-week arc tests whether the routine survives normal pressure.',
    verifySignal: 'Show the completed action and one adjustment for tomorrow.',
    titleSignal: 'Stabilization',
  },
];

const LONG_TAIL_ARCS: ArcDefinition[] = [
  {
    key: 'output-ladder',
    name: 'Output Ladder',
    preferredTags: ['output', 'finish', 'sets', 'report'],
    reason: 'Weekly arc favors finished work over new starts.',
    verifySignal: 'Weekly arc: mark the visible output or finished edge.',
    titleSignal: 'Output',
  },
  {
    key: 'proof-refinery',
    name: 'Proof Refinery',
    preferredTags: ['proof', 'audit', 'quality', 'capture'],
    reason: 'Weekly arc upgrades weak evidence into proof The System can read.',
    verifySignal: 'Weekly arc: label what the proof proves.',
    titleSignal: 'Proof',
  },
  {
    key: 'pressure-recovery',
    name: 'Pressure Recovery',
    preferredTags: ['recovery', 'restart', 'floor', 'pressure'],
    reason: 'Weekly arc turns drift into smaller restarts instead of harder punishment.',
    verifySignal: 'Weekly arc: include the reset action and what became easier.',
    titleSignal: 'Recovery',
  },
  {
    key: 'anchor-field',
    name: 'Anchor Field',
    preferredTags: ['body', 'energy', 'sleep', 'environment', 'setup'],
    reason: 'Weekly arc protects HP and stamina through body and environment anchors.',
    verifySignal: 'Weekly arc: show the anchor that protects the next quest.',
    titleSignal: 'Anchor',
  },
  {
    key: 'signal-week',
    name: 'Signal Week',
    preferredTags: ['social', 'signal', 'accountability', 'checkpoint'],
    reason: 'Weekly arc adds external signal so private effort becomes harder to ignore.',
    verifySignal: 'Weekly arc: record the signal, recipient, or saved checkpoint.',
    titleSignal: 'Signal',
  },
  {
    key: 'pattern-break',
    name: 'Pattern Break',
    preferredTags: ['blocker', 'debug', 'scope', 'risk', 'decision'],
    reason: 'Weekly arc hunts the repeated pattern behind stalled quests.',
    verifySignal: 'Weekly arc: name the pattern and the next test.',
    titleSignal: 'Pattern',
  },
];

const FAILURE_TAGS: Record<string, string[]> = {
  missed_reset: ['recovery', 'restart', 'floor', 'anchor', 'risk', 'setup'],
  proof_rejected: ['proof', 'quality', 'audit', 'capture'],
  quest_too_large: ['small', 'scope', 'floor', 'chain', 'planning'],
  boss_gate: ['boss', 'checkpoint', 'recovery', 'pressure'],
};

export function getLocalQuestArcPlan(cycle: number): LocalQuestArcPlan {
  const normalizedCycle = Math.max(1, Math.trunc(cycle || 1));
  const week = Math.floor((normalizedCycle - 1) / 7) + 1;
  const cycleInWeek = positiveModulo(normalizedCycle - 1, 7) + 1;
  const definition = week <= EARLY_ARCS.length
    ? EARLY_ARCS[week - 1]
    : LONG_TAIL_ARCS[positiveModulo(week - EARLY_ARCS.length - 1, LONG_TAIL_ARCS.length)];

  return {
    ...definition,
    week,
    cycleInWeek,
    isLongTail: week > EARLY_ARCS.length,
  };
}

export function getRepeatedFailureEvent(
  memory: LocalQuestMemory | undefined,
  cycle: number,
): LocalQuestFailureEvent | undefined {
  const arc = getLocalQuestArcPlan(cycle);
  const statKey = normalizeStat(memory?.repeatedFailures?.[0]);

  if (!arc.isLongTail || !statKey) {
    return undefined;
  }

  const failureReason = memory?.failureReasons?.find((reason) => typeof reason === 'string') ?? 'missed_reset';
  const tags = FAILURE_TAGS[failureReason] ?? FAILURE_TAGS.missed_reset;

  return {
    key: `repeat-${statKey.toLowerCase()}-${failureReason}`,
    statKey,
    preferredTags: tags,
    reason: `Repeated failure event: ${statKey} keeps appearing after ${failureReason}. The next version should be smaller and easier to prove.`,
    verifySignal: 'Repeated failure check: submit the smallest restart proof, not a perfect recovery story.',
    titleSignal: `${statKey} Recovery`,
  };
}

function normalizeStat(stat?: LocalStatKey): LocalStatKey | undefined {
  return stat === 'STR' || stat === 'AGI' || stat === 'VIT' || stat === 'INT' || stat === 'SNS' || stat === 'CHA'
    ? stat
    : undefined;
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}
