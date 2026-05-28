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
    archetype: 'calm leader',
    tone: 'calm, direct, short',
    chatDirective: 'Give decisive direction, name the priority, and end with one clear next action.',
    questDirective: 'Generate ambitious quests with visible proof and high accountability.',
  },
  {
    key: 'TACTICIAN',
    name: 'Tactician',
    archetype: 'careful planner',
    tone: 'clear, practical, focused',
    chatDirective: 'Diagnose the situation, give a short plan, and explain why the next move matters.',
    questDirective: 'Generate practical quests with clear sequencing and measurable outcomes.',
  },
  {
    key: 'MENTOR',
    name: 'Mentor',
    archetype: 'firm coach',
    tone: 'patient, clear, supportive',
    chatDirective: 'Correct gently, reduce confusion, and give one achievable next step.',
    questDirective: 'Generate sustainable quests that build discipline without overwhelming the user.',
  },
  {
    key: 'RIVAL',
    name: 'Rival',
    archetype: 'friendly rival',
    tone: 'energetic, direct, challenging',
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
    desc: 'Replace one active quest with a smaller quest.',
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
    effectType: 'mechanical',
    origin: 'core',
  },
  {
    key: 'IRON_WILL',
    name: 'IRON WILL',
    icon: '◇',
    unlocked: false,
    desc: 'Granted after recovering from repeated failed quests.',
    effect: 'Equipped: -1 HP damage from unshielded failures and resets.',
    effectType: 'mechanical',
    origin: 'core',
  },
  {
    key: 'NIGHT_HUNTER',
    name: 'NIGHT HUNTER',
    icon: '◐',
    unlocked: false,
    desc: 'Granted by completing late-night quest sets.',
    effect: 'Identity title. Marks late-cycle momentum; no stat mutation in v1.',
    effectType: 'identity',
    origin: 'core',
  },
  {
    key: 'PROOF_BEARER',
    name: 'PROOF BEARER',
    icon: '✧',
    unlocked: false,
    desc: 'Granted by a strong proof acceptance streak.',
    effect: 'Identity title. Marks strong proof habits; proof rules stay deterministic.',
    effectType: 'identity',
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
      { name: 'TRACE AWAKENED', icon: '✺', desc: 'The System found the first repeatable pattern in your behavior.', effect: 'Improves future title flavor.' },
      { name: 'EVIDENCE SPARK', icon: '✦', desc: 'Granted when intention becomes visible proof.', effect: 'Actions with proof become more important in future quests.' },
    ],
  },
  {
    id: 'CYCLE_CLEAR',
    shouldDrop: (state: GameState) => state.completedCycles >= 1,
    titles: [
      { name: 'CYCLE BREAKER', icon: '⬡', desc: 'Granted for finishing a full daily quest set.', effect: 'Daily completion becomes an important reward signal.' },
      { name: 'DAWN OPERATOR', icon: '☼', desc: 'The first complete loop stabilized your operating pattern.', effect: 'Future quests lean toward repeatable routines.' },
      { name: 'FOUNDATION HUNTER', icon: '◆', desc: 'Your first basic quest set was completed.', effect: 'Early progress becomes easier to notice.' },
    ],
  },
  {
    id: 'RECOVERY_SIGNAL',
    shouldDrop: (state: GameState) => state.failedQuestCount >= 1,
    titles: [
      { name: 'FALLEN SIGNAL', icon: '▣', desc: 'The System recorded failure without ending the run.', effect: 'Recovery patterns become easier to see.' },
      { name: 'FAULT READER', icon: '◬', desc: 'Granted when a failed quest becomes useful data.', effect: 'Failure review prompts become sharper.' },
      { name: 'BROKEN LOOP WITNESS', icon: '◇', desc: 'You have seen where the routine breaks.', effect: 'The System tracks repeat blockers more closely.' },
    ],
  },
  {
    id: 'PLANNING_PATH',
    shouldDrop: (state: GameState) => state.level >= 2 && (getCatalogStatValue(state, 'INT') >= 6 || state.aiMemory.preferredQuestStats.includes('INT')),
    titles: [
      { name: 'PLAN KEEPER', icon: 'list-checks', desc: 'Granted when your next steps become easier to name.', effect: 'Planning flavor unlocked. No stat or XP change.' },
      { name: 'CLEAR MIND', icon: 'brain', desc: 'The System sees cleaner choices before action.', effect: 'Future reward flavor can lean toward planning.' },
      { name: 'NEXT STEP', icon: 'map', desc: 'Your path is clearer after repeated focused work.', effect: 'Marks planning as a reward direction only.' },
    ],
  },
  {
    id: 'EXECUTION_PATH',
    shouldDrop: (state: GameState) => state.level >= 2 && (getCatalogStatValue(state, 'STR') >= 6 || state.completedCycles >= 2 || state.aiMemory.preferredQuestStats.includes('STR')),
    titles: [
      { name: 'HEAVY FINISH', icon: 'dumbbell', desc: 'Granted when hard work turns into a finished quest.', effect: 'Execution flavor unlocked. No stat or XP change.' },
      { name: 'DONE MAKER', icon: 'hammer', desc: 'The System records a pattern of finishing what starts.', effect: 'Future reward flavor can lean toward execution.' },
      { name: 'IRON PUSH', icon: 'shield', desc: 'You kept pressure on the mission until it closed.', effect: 'Marks execution as a reward direction only.' },
    ],
  },
  {
    id: 'MOMENTUM_PATH',
    shouldDrop: (state: GameState) => state.level >= 2 && (getCatalogStatValue(state, 'AGI') >= 6 || state.dailyStreak >= 2 || state.aiMemory.preferredQuestStats.includes('AGI')),
    titles: [
      { name: 'QUICK START', icon: 'zap', desc: 'Granted when you return to action without much delay.', effect: 'Momentum flavor unlocked. No stat or XP change.' },
      { name: 'FAST RETURN', icon: 'refresh-cw', desc: 'The System sees quicker restarts after pressure.', effect: 'Future reward flavor can lean toward momentum.' },
      { name: 'SPARK STEP', icon: 'footprints', desc: 'Small action became enough to restart the run.', effect: 'Marks momentum as a reward direction only.' },
    ],
  },
  {
    id: 'RESILIENCE_PATH',
    shouldDrop: (state: GameState) => state.level >= 2 && (getCatalogStatValue(state, 'VIT') >= 6 || state.failedQuestCount >= 2 || state.aiMemory.preferredQuestStats.includes('VIT')),
    titles: [
      { name: 'STEADY HEART', icon: 'heart-pulse', desc: 'Granted when pressure does not end the path.', effect: 'Resilience flavor unlocked. No stat or XP change.' },
      { name: 'RESET READY', icon: 'rotate-ccw', desc: 'The System sees that a bad day can become a restart.', effect: 'Future reward flavor can lean toward resilience.' },
      { name: 'HOLD POINT', icon: 'anchor', desc: 'You kept a stable point while the run got messy.', effect: 'Marks resilience as a reward direction only.' },
    ],
  },
  {
    id: 'PROOF_PATH',
    shouldDrop: (state: GameState) => state.level >= 2 && (getCatalogStatValue(state, 'SNS') >= 6 || state.proofStreak >= 3 || state.aiMemory.preferredQuestStats.includes('SNS')),
    titles: [
      { name: 'PROOF EYE', icon: 'eye', desc: 'Granted when the proof pattern becomes easier to read.', effect: 'Proof flavor unlocked. No stat or XP change.' },
      { name: 'TRUE MARK', icon: 'badge-check', desc: 'The System sees cleaner proof after repeated effort.', effect: 'Future reward flavor can lean toward proof.' },
      { name: 'CLEAR TRACE', icon: 'scan-line', desc: 'Your actions leave proof that is easier to follow.', effect: 'Marks proof as a reward direction only.' },
    ],
  },
  {
    id: 'PRESENCE_PATH',
    shouldDrop: (state: GameState) => state.level >= 2 && (getCatalogStatValue(state, 'CHA') >= 6 || state.completedCycles >= 3 || state.aiMemory.preferredQuestStats.includes('CHA')),
    titles: [
      { name: 'CLEAR VOICE', icon: 'message-circle', desc: 'Granted when your work is easier to explain.', effect: 'Presence flavor unlocked. No stat or XP change.' },
      { name: 'OPEN SIGNAL', icon: 'radio', desc: 'The System sees stronger updates and clearer intent.', effect: 'Future reward flavor can lean toward presence.' },
      { name: 'TRUE NOTICE', icon: 'megaphone', desc: 'Your progress became visible enough to report.', effect: 'Marks presence as a reward direction only.' },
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
      { name: 'TRACE MEMORY', icon: '✧', desc: 'Passive. Completed proof gives the app better learning data.' },
      { name: 'SIGNAL THREAD', icon: '⌁', desc: 'Passive. Chat and proof begin to connect into one behavior map.' },
    ],
  },
  {
    id: 'STAT_ECHO',
    shouldDrop: (state: GameState) => state.level >= 2,
    skills: [
      { name: 'STAT ECHO', icon: '△', desc: 'Passive. Your strongest stat influences future messages.' },
      { name: 'ARC COMPASS', icon: '✦', desc: 'Passive. Your current path becomes clearer after level gain.' },
      { name: 'SYSTEM INSTINCT', icon: '◈', desc: 'Passive. The System surfaces smaller next moves when momentum drops.' },
    ],
  },
  {
    id: 'TACTICAL_MIND',
    shouldDrop: (state: GameState) => state.level >= 3 && getCatalogStatValue(state, 'INT') >= 6,
    skills: [
      { name: 'PLAN READ', icon: 'clipboard-list', desc: 'Passive. Planning can shape future messages and reward flavor.' },
      { name: 'CLEAR ORDER', icon: 'list-ordered', desc: 'Passive. The System can frame hard quests as simpler steps.' },
      { name: 'FOCUS LINE', icon: 'route', desc: 'Passive. Future hints can point toward the next best step.' },
    ],
  },
  {
    id: 'POWER_FINISH',
    shouldDrop: (state: GameState) => state.level >= 3 && (getCatalogStatValue(state, 'STR') >= 6 || state.completedCycles >= 2),
    skills: [
      { name: 'FINISH MARK', icon: 'check-circle-2', desc: 'Passive. Finished work can guide execution-flavored rewards.' },
      { name: 'HARD PUSH', icon: 'dumbbell', desc: 'Passive. The System can notice quests that take extra effort.' },
      { name: 'CLOSE OUT', icon: 'flag', desc: 'Passive. Future flavor can focus on ending work cleanly.' },
    ],
  },
  {
    id: 'MOMENTUM_STEP',
    shouldDrop: (state: GameState) => state.level >= 3 && (getCatalogStatValue(state, 'AGI') >= 6 || state.dailyStreak >= 2),
    skills: [
      { name: 'FAST START', icon: 'zap', desc: 'Passive. Quick restarts can shape future reward flavor.' },
      { name: 'NEXT MOVE', icon: 'arrow-right', desc: 'Passive. The System can frame stuck moments as one small move.' },
      { name: 'PACE CHECK', icon: 'gauge', desc: 'Passive. Momentum changes can become clearer in messages.' },
    ],
  },
  {
    id: 'ANCHOR_FIELD',
    shouldDrop: (state: GameState) => state.level >= 3 && (getCatalogStatValue(state, 'VIT') >= 6 || state.failedQuestCount >= 2),
    skills: [
      { name: 'STEADY BASE', icon: 'anchor', desc: 'Passive. Recovery patterns can shape future reward flavor.' },
      { name: 'RESET MARK', icon: 'rotate-ccw', desc: 'Passive. The System can notice cleaner restarts after a miss.' },
      { name: 'HOLD LINE', icon: 'shield', desc: 'Passive. Pressure can be reflected in messages without changing penalties.' },
    ],
  },
  {
    id: 'PROOF_FOCUS',
    shouldDrop: (state: GameState) => state.level >= 3 && (getCatalogStatValue(state, 'SNS') >= 6 || state.proofStreak >= 3),
    skills: [
      { name: 'PROOF READ', icon: 'eye', desc: 'Passive. Proof quality can guide future reward flavor.' },
      { name: 'TRUE NOTE', icon: 'notebook-pen', desc: 'Passive. Clear notes can become stronger hints for future quests.' },
      { name: 'DETAIL LINE', icon: 'scan-line', desc: 'Passive. The System can notice which proof details help most.' },
    ],
  },
  {
    id: 'PRESENCE_MARK',
    shouldDrop: (state: GameState) => state.level >= 3 && (getCatalogStatValue(state, 'CHA') >= 6 || state.completedCycles >= 3),
    skills: [
      { name: 'CLEAR UPDATE', icon: 'message-circle', desc: 'Passive. Better updates can shape presence-flavored rewards.' },
      { name: 'OPEN VOICE', icon: 'megaphone', desc: 'Passive. The System can notice when progress is easier to share.' },
      { name: 'SOCIAL PROOF', icon: 'users', desc: 'Passive. Reported progress can become a clearer reward direction.' },
    ],
  },
];

function getCatalogStatValue(state: Pick<GameState, 'stats'>, key: Stat['key']) {
  return state.stats.find((stat) => stat.key === key)?.value ?? 0;
}

export const fallbackDirectiveCopy: Record<SystemEventType, SystemDirective> = {
  quest_completed: {
    notificationTitle: 'QUEST ACCEPTED',
    systemMessage: 'Quest completed. The System is tracking your proof and pace.',
    nextAction: 'Check remaining quests and keep going.',
    unlockHint: 'Repeated proof unlocks stronger title signals.',
  },
  level_up: {
    notificationTitle: 'LEVEL UP READY',
    systemMessage: 'Growth detected. Choose your points before the next daily reset.',
    nextAction: 'Confirm stat points and choose one skill.',
    unlockHint: 'Skill paths evolve when stats and proof align.',
  },
  title_unlocked: {
    notificationTitle: 'TITLE SIGNAL',
    systemMessage: 'A new title formed from repeated behavior.',
    nextAction: 'Open Status and continue the current path.',
    unlockHint: 'Titles strengthen when their behavior pattern repeats.',
  },
  daily_reset: {
    notificationTitle: 'DAILY RESET',
    systemMessage: 'Daily reset passed. Unfinished quests were turned into in-app penalties.',
    nextAction: 'Review failed quests and start the next set cleanly.',
    unlockHint: 'Recovery titles can appear when missed quests turn into new proof.',
  },
  proof_reviewed: {
    notificationTitle: 'PROOF REVIEWED',
    systemMessage: 'Proof was checked. The System learns from proof quality.',
    nextAction: 'Continue with the highest-stake pending quest.',
    unlockHint: 'Strong proof streaks reveal proof-focused skills.',
  },
  daily_clear: {
    notificationTitle: 'DAILY CLEAR',
    systemMessage: 'Daily quests cleared. The System records what improved, what resisted, and what should be watched tomorrow.',
    nextAction: 'Review the Log, then rest or prepare tomorrow’s first quest.',
    unlockHint: 'Daily clears build title, class, and boss gate signals.',
  },
};
