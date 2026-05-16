import type {
  BaselineKey,
  GameState,
  QuestDifficulty,
  Skill,
  Stat,
  StatBand,
  SystemDirective,
  SystemEventType,
  SystemPersona,
  Title,
} from './system';

export const LOG_CAP = 100;

export const rankMilestones = [
  { rank: 'S', level: 50, completedCycles: 180, bossStreak: 12 },
  { rank: 'A', level: 35, completedCycles: 100, bossStreak: 8 },
  { rank: 'B', level: 22, completedCycles: 55, bossStreak: 5 },
  { rank: 'C', level: 12, completedCycles: 25, bossStreak: 3 },
  { rank: 'D', level: 5, completedCycles: 7, bossStreak: 1 },
  { rank: 'E', level: 1, completedCycles: 0, bossStreak: 0 },
];

export const difficultyXpRanges: Record<QuestDifficulty, { min: number; max: number; penaltyRatio: number }> = {
  easy: { min: 40, max: 70, penaltyRatio: 0.25 },
  normal: { min: 80, max: 140, penaltyRatio: 0.4 },
  hard: { min: 150, max: 240, penaltyRatio: 0.55 },
  boss: { min: 300, max: 600, penaltyRatio: 0.7 },
};

export const AI_TOKEN_BUDGET = {
  protocolMaxBytes: 2600,
  snapshotMaxBytes: 1400,
  eventMaxBytes: 700,
  totalMaxBytes: 5200,
};

export const defaultStats: Stat[] = [
  { key: 'STR', label: 'Strength', value: 1 },
  { key: 'AGI', label: 'Agility', value: 1 },
  { key: 'VIT', label: 'Vitality', value: 1 },
  { key: 'INT', label: 'Intellect', value: 1 },
  { key: 'SNS', label: 'Sense', value: 1 },
  { key: 'CHA', label: 'Charisma', value: 1 },
];

export const statBands: Array<{ min: number; max: number; band: StatBand }> = [
  { min: 0, max: 9, band: { label: 'Dormant', range: '0-9', description: 'Untrained. The System sees this as unstable.' } },
  { min: 10, max: 19, band: { label: 'Novice', range: '10-19', description: 'Early control. Usable, but easy to disrupt.' } },
  { min: 20, max: 39, band: { label: 'Trained', range: '20-39', description: 'Reliable under normal pressure.' } },
  { min: 40, max: 59, band: { label: 'Adept', range: '40-59', description: 'Strong enough to alter skill efficiency.' } },
  { min: 60, max: 79, band: { label: 'Elite', range: '60-79', description: 'High performance. The System adapts around it.' } },
  { min: 80, max: 100, band: { label: 'Master', range: '80-100', description: 'Rare control. Major mechanical advantage.' } },
];

export const systemPersonas: SystemPersona[] = [
  {
    key: 'MONARCH',
    name: 'Monarch',
    archetype: 'calm ruler',
    tone: 'commanding, composed, concise',
    chatDirective: 'Give decisive direction, name the priority, and end with one clear next action.',
    questDirective: 'Generate ambitious quests with visible proof and high accountability.',
  },
  {
    key: 'TACTICIAN',
    name: 'Tactician',
    archetype: 'battle strategist',
    tone: 'analytical, precise, tactical',
    chatDirective: 'Diagnose the situation, give a short plan, and explain why the next move matters.',
    questDirective: 'Generate practical quests with clear sequencing and measurable outcomes.',
  },
  {
    key: 'MENTOR',
    name: 'Mentor',
    archetype: 'strict teacher',
    tone: 'firm, calm, protective',
    chatDirective: 'Correct gently, reduce confusion, and give one achievable next step.',
    questDirective: 'Generate sustainable quests that build discipline without overwhelming the user.',
  },
  {
    key: 'RIVAL',
    name: 'Rival',
    archetype: 'competitive challenger',
    tone: 'competitive, sharp, energetic',
    chatDirective: 'Apply controlled pressure, keep it safe, and turn the answer into a challenge with a clear finish line.',
    questDirective: 'Generate quests that feel like direct challenges with fast feedback.',
  },
];

export const skillCatalog: Skill[] = [
  {
    key: 'REROLL',
    name: 'REROLL',
    icon: '↻',
    level: 0,
    maxLevel: 3,
    unlocked: false,
    type: 'active',
    mpCost: 15,
    cd: '12h',
    cooldownHours: 12,
    cooldownUntil: null,
    unlockRequirement: 'Spend 1 skill point.',
    desc: 'Replace one active quest with a recalibrated objective.',
  },
  {
    key: 'SHIELD',
    name: 'SHIELD',
    icon: '◇',
    level: 0,
    maxLevel: 3,
    unlocked: false,
    type: 'active',
    mpCost: 25,
    cd: '24h',
    cooldownHours: 24,
    cooldownUntil: null,
    unlockRequirement: 'Spend 1 skill point.',
    desc: 'Block the next failed-quest penalty. The failure is still recorded.',
  },
  {
    key: 'OVERDRIVE',
    name: 'OVERDRIVE',
    icon: '⚡',
    level: 0,
    maxLevel: 3,
    unlocked: false,
    type: 'active',
    mpCost: 20,
    cd: '24h',
    cooldownHours: 24,
    cooldownUntil: null,
    unlockRequirement: 'Spend 1 skill point.',
    desc: 'The next accepted quest grants bonus EXP.',
  },
  {
    key: 'TIME_EXTEND',
    name: 'TIME EXTEND',
    icon: '⌛',
    level: 0,
    maxLevel: 2,
    unlocked: false,
    type: 'active',
    mpCost: 40,
    cd: '48h',
    cooldownHours: 48,
    cooldownUntil: null,
    unlockRequirement: 'Reach level 3 and spend 1 skill point.',
    desc: 'Add two hours to today\'s remaining quest deadlines.',
  },
  {
    key: 'BREAKDOWN',
    name: 'BREAKDOWN',
    icon: '✦',
    level: 1,
    maxLevel: 3,
    unlocked: true,
    type: 'active',
    mpCost: 10,
    cd: '6h',
    cooldownHours: 6,
    cooldownUntil: null,
    unlockRequirement: 'Starter System utility.',
    desc: 'Split one quest into smaller execution steps.',
  },
];

export const baselineStats: Record<BaselineKey, Stat[]> = {
  beginner: [
    { key: 'STR', label: 'Strength', value: 1 },
    { key: 'AGI', label: 'Agility', value: 1 },
    { key: 'VIT', label: 'Vitality', value: 1 },
    { key: 'INT', label: 'Intellect', value: 1 },
    { key: 'SNS', label: 'Sense', value: 1 },
    { key: 'CHA', label: 'Charisma', value: 1 },
  ],
  intermediate: [
    { key: 'STR', label: 'Strength', value: 3 },
    { key: 'AGI', label: 'Agility', value: 3 },
    { key: 'VIT', label: 'Vitality', value: 4 },
    { key: 'INT', label: 'Intellect', value: 4 },
    { key: 'SNS', label: 'Sense', value: 2 },
    { key: 'CHA', label: 'Charisma', value: 2 },
  ],
  advanced: [
    { key: 'STR', label: 'Strength', value: 6 },
    { key: 'AGI', label: 'Agility', value: 6 },
    { key: 'VIT', label: 'Vitality', value: 7 },
    { key: 'INT', label: 'Intellect', value: 7 },
    { key: 'SNS', label: 'Sense', value: 5 },
    { key: 'CHA', label: 'Charisma', value: 5 },
  ],
};

export const defaultTitles: Title[] = [
  {
    key: 'THE_PERSISTENT',
    name: 'THE PERSISTENT',
    icon: '✦',
    unlocked: false,
    desc: 'Granted by a 7-day completion streak.',
    effect: '+5% EXP on accepted quests.',
    origin: 'core',
  },
  {
    key: 'IRON_WILL',
    name: 'IRON WILL',
    icon: '◇',
    unlocked: false,
    desc: 'Granted after recovering from repeated failed quests.',
    effect: 'Small resistance to in-app penalties.',
    origin: 'core',
  },
  {
    key: 'NIGHT_HUNTER',
    name: 'NIGHT HUNTER',
    icon: '◐',
    unlocked: false,
    desc: 'Granted by completing late-night quest cycles.',
    effect: 'Improves time-related skill tuning.',
    origin: 'core',
  },
  {
    key: 'PROOF_BEARER',
    name: 'PROOF BEARER',
    icon: '✧',
    unlocked: false,
    desc: 'Granted by a strong proof acceptance streak.',
    effect: 'Improves proof leniency slightly.',
    origin: 'core',
  },
];

type TitleRewardTemplate = {
  name: string;
  icon: string;
  desc: string;
  effect: string;
};

type SkillRewardTemplate = {
  name: string;
  icon: string;
  desc: string;
};

export const titleDropPools: Array<{
  id: string;
  shouldDrop: (state: GameState) => boolean;
  titles: TitleRewardTemplate[];
}> = [
  {
    id: 'FIRST_PROOF',
    shouldDrop: (state: GameState) => state.proofStreak >= 1,
    titles: [
      { name: 'SIGNAL BEARER', icon: '◈', desc: 'A first proof signal was recognized by the System.', effect: 'Marks the first stable proof imprint.' },
      { name: 'TRACE AWAKENED', icon: '✺', desc: 'The System found the first repeatable trace in your behavior.', effect: 'Improves future title flavor calibration.' },
      { name: 'EVIDENCE SPARK', icon: '✦', desc: 'Granted when intention becomes a visible artifact.', effect: 'Proof-backed actions are prioritized in future directives.' },
    ],
  },
  {
    id: 'CYCLE_CLEAR',
    shouldDrop: (state: GameState) => state.completedCycles >= 1,
    titles: [
      { name: 'CYCLE BREAKER', icon: '⬡', desc: 'Granted for closing a full daily cycle.', effect: 'Cycle completion becomes a dominant reward signal.' },
      { name: 'DAWN OPERATOR', icon: '☼', desc: 'The first complete loop stabilized your operating pattern.', effect: 'Future quests lean toward repeatable routines.' },
      { name: 'FOUNDATION HUNTER', icon: '◆', desc: 'A basic protocol has been completed without collapse.', effect: 'Foundation arc progress is easier to detect.' },
    ],
  },
  {
    id: 'RECOVERY_SIGNAL',
    shouldDrop: (state: GameState) => state.failedQuestCount >= 1,
    titles: [
      { name: 'FALLEN SIGNAL', icon: '▣', desc: 'The System recorded failure without ending the run.', effect: 'Recovery patterns become visible to directives.' },
      { name: 'FAULT READER', icon: '◬', desc: 'Granted when a failed objective becomes usable data.', effect: 'Failure review prompts become sharper.' },
      { name: 'BROKEN LOOP WITNESS', icon: '◇', desc: 'You have seen where the protocol breaks.', effect: 'The System tracks repeat blockers more closely.' },
    ],
  },
];

export const passiveSkillDropPools: Array<{
  id: string;
  shouldDrop: (state: GameState) => boolean;
  skills: SkillRewardTemplate[];
}> = [
  {
    id: 'PROOF_SENSE',
    shouldDrop: (state: GameState) => state.proofStreak >= 2,
    skills: [
      { name: 'ARTIFACT SENSE', icon: '◌', desc: 'Passive. The System is better at turning proof notes into future quest clues.' },
      { name: 'TRACE MEMORY', icon: '✧', desc: 'Passive. Completed evidence leaves stronger calibration data.' },
      { name: 'SIGNAL THREAD', icon: '⌁', desc: 'Passive. Chat and proof begin to connect into one behavior map.' },
    ],
  },
  {
    id: 'STAT_ECHO',
    shouldDrop: (state: GameState) => state.level >= 2,
    skills: [
      { name: 'STAT ECHO', icon: '△', desc: 'Passive. Your strongest attribute influences the language of future directives.' },
      { name: 'ARC COMPASS', icon: '✦', desc: 'Passive. Current arc wording becomes more consistent after level gain.' },
      { name: 'SYSTEM INSTINCT', icon: '◈', desc: 'Passive. The System surfaces smaller next moves when momentum drops.' },
    ],
  },
];

export const fallbackDirectiveCopy: Record<SystemEventType, SystemDirective> = {
  quest_completed: {
    notificationTitle: 'OBJECTIVE ACCEPTED',
    systemMessage: 'Completion registered. The System is tracking proof consistency and execution tempo.',
    nextAction: 'Inspect remaining quests and preserve the cycle.',
    unlockHint: 'Repeated proof unlocks stronger title signals.',
  },
  level_up: {
    notificationTitle: 'LEVEL THRESHOLD REACHED',
    systemMessage: 'Growth detected. Allocate points before the next pressure window.',
    nextAction: 'Confirm stat allocation and choose a skill path.',
    unlockHint: 'Skill paths evolve when stats and proof align.',
  },
  title_unlocked: {
    notificationTitle: 'TITLE SIGNAL',
    systemMessage: 'A title resonance has formed from repeated behavior.',
    nextAction: 'Inspect Status and continue the active arc.',
    unlockHint: 'Titles strengthen when their behavior pattern repeats.',
  },
  daily_reset: {
    notificationTitle: 'CYCLE CLOSED',
    systemMessage: 'The reset window has passed. Unfinished objectives were converted into consequence data.',
    nextAction: 'Review failed objectives and start the next cycle cleanly.',
    unlockHint: 'Recovery titles appear when failure is converted into proof.',
  },
  proof_reviewed: {
    notificationTitle: 'PROOF REVIEWED',
    systemMessage: 'Evidence was processed. The System updates future calibration from proof quality.',
    nextAction: 'Continue with the highest-stake pending quest.',
    unlockHint: 'Strong evidence streaks reveal proof-oriented skills.',
  },
};
