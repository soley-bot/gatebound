export type LocalStatKey = 'STR' | 'AGI' | 'VIT' | 'INT' | 'SNS' | 'CHA';

export type LocalQuestDifficulty = 'easy' | 'normal' | 'hard' | 'boss';

export type LocalProofType = 'note' | 'photo' | 'timer' | 'screenshot';

export type LocalProofStyle = 'note' | 'photo' | 'timer' | 'mixed';

export type LocalQuestStat = {
  key: LocalStatKey;
  value: number;
};

export type LocalQuestProfile = {
  focus: string;
  goals: string[];
  dailyMinutes?: number;
  proofStyle?: LocalProofStyle;
};

export type LocalQuestMemory = {
  strongestStat?: LocalStatKey;
  weakestStat?: LocalStatKey;
  preferredQuestStats?: LocalStatKey[];
  avoidedQuestStats?: LocalStatKey[];
  repeatedFailures?: LocalStatKey[];
  preferredProofTypes?: LocalProofType[];
  proofQualityTrend?: 'unknown' | 'weak' | 'steady' | 'strong';
  motivatingTone?: 'firm' | 'steady' | 'recovery' | 'urgent';
  failureReasons?: string[];
  blockers?: string[];
};

export type LocalQuestContext = {
  profile: LocalQuestProfile;
  cycle: number;
  stats: LocalQuestStat[];
  memory?: LocalQuestMemory;
  introCycle?: boolean;
  questCount?: number;
  bossInterval?: number;
};

export type LocalQuestDraft = {
  title: string;
  description: string;
  statKey: LocalStatKey;
  xpReward: number;
  stake: number;
  verify: string;
  penalty: string;
  reasoning: string;
  difficulty: LocalQuestDifficulty;
  proofTypes: LocalProofType[];
  breakdown?: string[];
  rewardProfile?: {
    statAllocation?: Partial<Record<LocalStatKey, number>>;
    skillFocus?: string;
    titleSignal?: string;
    rewardStyle?: string;
    reason?: string;
  };
  localLibraryId: string;
  arc: string;
};

export type LocalGeneratedQuestInput = {
  id?: string;
  title: string;
  description: string;
  stat_key: LocalStatKey;
  difficulty: LocalQuestDifficulty;
  xp_reward: number;
  stake: number;
  verification_requirements: string[];
  ai_reasoning: string;
  reward_profile?: {
    stat_allocation?: Partial<Record<LocalStatKey, number>>;
    skill_focus?: string;
    title_signal?: string;
    reward_style?: string;
    reason?: string;
  };
};

type QuestTemplate = {
  key: string;
  statKey: LocalStatKey;
  title: string;
  description: string;
  proofTypes: LocalProofType[];
  verify: string;
  penalty: string;
  reasoning: string;
  minutes: number;
  xpReward: number;
  stake: number;
  difficulty: Exclude<LocalQuestDifficulty, 'boss'>;
  breakdown: string[];
  tags: string[];
};

type BossTemplate = Omit<QuestTemplate, 'difficulty'> & {
  difficulty: 'boss';
};

type SlotValues = {
  focus: string;
  firstGoal: string;
  secondGoal: string;
  thirdGoal: string;
  blocker: string;
  proofNoun: string;
  minutes: string;
};

const STAT_KEYS: LocalStatKey[] = ['STR', 'AGI', 'VIT', 'INT', 'SNS', 'CHA'];

const ARC_NAMES = [
  'Gate Contact',
  'Foundation Sweep',
  'Signal Hunt',
  'Pressure Week',
  'Proof Chain',
  'Recovery Loop',
  'Boss Approach',
  'Rank Stabilizer',
  'Momentum Split',
  'Control Tower',
  'Quiet Upgrade',
  'Final Checkpoint',
  'Return Gate',
  'Second Pass',
];

const QUEST_BANK: QuestTemplate[] = [
  {
    key: 'str-output-sprint',
    statKey: 'STR',
    title: 'Output Sprint',
    description: 'Produce one concrete piece of work for {firstGoal}. Keep it small enough to finish.',
    proofTypes: ['note', 'photo'],
    verify: 'Submit a before and after note. Photo proof is optional.',
    penalty: 'STR growth slows because effort did not become output.',
    reasoning: 'STR quests turn intent into visible work.',
    minutes: 35,
    xpReward: 120,
    stake: 3,
    difficulty: 'normal',
    breakdown: ['Pick the smallest deliverable.', 'Work until it exists.', 'Record what changed.'],
    tags: ['output', 'push'],
  },
  {
    key: 'str-hard-rep',
    statKey: 'STR',
    title: 'Hard Rep',
    description: 'Do the task for {focus} that you have been avoiding. One clean rep is enough.',
    proofTypes: ['note', 'timer'],
    verify: 'Submit a note naming the avoided task and the completed rep.',
    penalty: 'XP loss and STR decay for dodging the pressure point.',
    reasoning: 'The fastest STR gain is often the avoided rep.',
    minutes: 25,
    xpReward: 115,
    stake: 3,
    difficulty: 'normal',
    breakdown: ['Name the avoided rep.', 'Set a short timer.', 'Finish one version.'],
    tags: ['pressure', 'avoidance'],
  },
  {
    key: 'str-clean-finish',
    statKey: 'STR',
    title: 'Clean Finish',
    description: 'Finish one half-done item tied to {secondGoal}. Do not start a new branch.',
    proofTypes: ['note', 'screenshot'],
    verify: 'Submit proof that the item moved from unfinished to finished.',
    penalty: 'Completion pressure remains active until proof is submitted.',
    reasoning: 'Finishing builds more STR than collecting more starts.',
    minutes: 30,
    xpReward: 125,
    stake: 3,
    difficulty: 'normal',
    breakdown: ['Choose one unfinished item.', 'Remove one blocker.', 'Mark the finish.'],
    tags: ['finish', 'execution'],
  },
  {
    key: 'str-effort-floor',
    statKey: 'STR',
    title: 'Effort Floor',
    description: 'Complete a minimum viable effort block for {firstGoal}. No perfect version required.',
    proofTypes: ['timer', 'note'],
    verify: 'Submit timer proof or a short effort log.',
    penalty: 'The System records an unstable effort floor.',
    reasoning: 'A reliable floor beats a dramatic spike.',
    minutes: 20,
    xpReward: 95,
    stake: 2,
    difficulty: 'easy',
    breakdown: ['Define the floor.', 'Complete the block.', 'Log the result.'],
    tags: ['floor', 'consistency'],
  },
  {
    key: 'str-resistance-cut',
    statKey: 'STR',
    title: 'Resistance Cut',
    description: 'Remove one physical or setup friction point blocking {thirdGoal}.',
    proofTypes: ['photo', 'note'],
    verify: 'Submit a note or photo showing what was cleared.',
    penalty: 'Future quests keep the same friction penalty.',
    reasoning: 'STR also means clearing the path before the push.',
    minutes: 15,
    xpReward: 85,
    stake: 2,
    difficulty: 'easy',
    breakdown: ['Find one friction point.', 'Clear it.', 'Record the new state.'],
    tags: ['setup', 'friction'],
  },
  {
    key: 'str-double-set',
    statKey: 'STR',
    title: 'Double Set',
    description: 'Do two short work sets for {focus} with a reset between them.',
    proofTypes: ['timer', 'note'],
    verify: 'Submit two timestamps or a note with both sets listed.',
    penalty: 'STR reward drops if only one set is proven.',
    reasoning: 'Two controlled sets train repeatable pressure.',
    minutes: 40,
    xpReward: 145,
    stake: 4,
    difficulty: 'hard',
    breakdown: ['Run set one.', 'Take a short reset.', 'Run set two.'],
    tags: ['sets', 'hard'],
  },
  {
    key: 'agi-two-minute-start',
    statKey: 'AGI',
    title: 'Two Minute Start',
    description: 'Start {firstGoal} within two minutes of opening this quest. Continue for at least ten.',
    proofTypes: ['timer', 'note'],
    verify: 'Submit a timer or note with start time and action taken.',
    penalty: 'AGI cooldown remains slow because start friction won.',
    reasoning: 'AGI improves when starts become immediate.',
    minutes: 10,
    xpReward: 75,
    stake: 1,
    difficulty: 'easy',
    breakdown: ['Open the quest.', 'Start immediately.', 'Log the first action.'],
    tags: ['start', 'speed'],
  },
  {
    key: 'agi-rapid-reset',
    statKey: 'AGI',
    title: 'Rapid Reset',
    description: 'Recover one slipped task for {secondGoal}. Restart without rewriting the whole plan.',
    proofTypes: ['note'],
    verify: 'Submit a note naming the slip and the restarted action.',
    penalty: 'Momentum penalty remains until a restart is proven.',
    reasoning: 'AGI is measured by restart speed after drift.',
    minutes: 15,
    xpReward: 90,
    stake: 2,
    difficulty: 'easy',
    breakdown: ['Name the slip.', 'Choose the next action.', 'Restart now.'],
    tags: ['restart', 'recovery'],
  },
  {
    key: 'agi-context-switch',
    statKey: 'AGI',
    title: 'Clean Switch',
    description: 'Switch into {focus} cleanly: close distractions, set the next action, then work.',
    proofTypes: ['screenshot', 'timer', 'note'],
    verify: 'Submit a note or screenshot showing the cleared setup.',
    penalty: 'AGI gain is blocked by noisy transitions.',
    reasoning: 'Fast movement still needs clean direction.',
    minutes: 20,
    xpReward: 100,
    stake: 2,
    difficulty: 'normal',
    breakdown: ['Close unrelated inputs.', 'Write the next action.', 'Work the block.'],
    tags: ['transition', 'focus'],
  },
  {
    key: 'agi-micro-chain',
    statKey: 'AGI',
    title: 'Micro Chain',
    description: 'Complete three tiny actions that move {thirdGoal} forward.',
    proofTypes: ['note'],
    verify: 'Submit a three-line note, one line per action.',
    penalty: 'The chain breaks and AGI growth stalls.',
    reasoning: 'Small linked actions build movement speed.',
    minutes: 18,
    xpReward: 95,
    stake: 2,
    difficulty: 'easy',
    breakdown: ['Action one.', 'Action two.', 'Action three.'],
    tags: ['chain', 'small'],
  },
  {
    key: 'agi-decision-lock',
    statKey: 'AGI',
    title: 'Decision Lock',
    description: 'Make one pending decision for {firstGoal} and act on it immediately.',
    proofTypes: ['note', 'screenshot'],
    verify: 'Submit the decision and the action it unlocked.',
    penalty: 'AGI loss for staying in selection mode.',
    reasoning: 'Decisions become AGI only when followed by motion.',
    minutes: 20,
    xpReward: 105,
    stake: 3,
    difficulty: 'normal',
    breakdown: ['Name the decision.', 'Pick the path.', 'Take the first action.'],
    tags: ['decision', 'motion'],
  },
  {
    key: 'agi-speed-trial',
    statKey: 'AGI',
    title: 'Speed Trial',
    description: 'Complete a timed 25 minute push for {focus}. Stop when the timer ends.',
    proofTypes: ['timer', 'note'],
    verify: 'Submit timer proof and a one-line result.',
    penalty: 'Speed trial reward is lost without timer proof.',
    reasoning: 'A bounded sprint tests usable pace.',
    minutes: 25,
    xpReward: 130,
    stake: 3,
    difficulty: 'normal',
    breakdown: ['Set timer.', 'Push once.', 'Write the result.'],
    tags: ['timer', 'pace'],
  },
  {
    key: 'vit-body-check',
    statKey: 'VIT',
    title: 'Body Check',
    description: 'Complete a walk, stretch, workout, or mobility block before returning to {focus}.',
    proofTypes: ['timer', 'photo', 'note'],
    verify: 'Submit a note, timer, or photo proof.',
    penalty: 'HP pressure increases when body maintenance is skipped.',
    reasoning: 'VIT keeps the rest of the build usable.',
    minutes: 20,
    xpReward: 100,
    stake: 2,
    difficulty: 'easy',
    breakdown: ['Pick the body block.', 'Complete it.', 'Record energy after.'],
    tags: ['body', 'energy'],
  },
  {
    key: 'vit-fuel-water',
    statKey: 'VIT',
    title: 'Fuel Check',
    description: 'Handle one basic energy need: water, meal, medication, sunlight, or rest setup.',
    proofTypes: ['note', 'photo'],
    verify: 'Submit a short note or photo showing the care action.',
    penalty: 'VIT reward blocked by ignored maintenance.',
    reasoning: 'A depleted body makes every quest more expensive.',
    minutes: 10,
    xpReward: 70,
    stake: 1,
    difficulty: 'easy',
    breakdown: ['Choose the energy need.', 'Handle it.', 'Log the effect.'],
    tags: ['care', 'energy'],
  },
  {
    key: 'vit-sleep-anchor',
    statKey: 'VIT',
    title: 'Sleep Anchor',
    description: 'Set one sleep or wind-down anchor that protects tomorrow from {blocker}.',
    proofTypes: ['note', 'photo'],
    verify: 'Submit the anchor and when it will happen.',
    penalty: 'Tomorrow starts with lower HP buffer.',
    reasoning: 'VIT quests can win the next day before it starts.',
    minutes: 12,
    xpReward: 80,
    stake: 2,
    difficulty: 'easy',
    breakdown: ['Pick the anchor.', 'Prepare it.', 'Record the time.'],
    tags: ['sleep', 'tomorrow'],
  },
  {
    key: 'vit-environment-reset',
    statKey: 'VIT',
    title: 'Environment Reset',
    description: 'Reset the space you use for {focus}: clear, charge, refill, or prepare one station.',
    proofTypes: ['photo', 'note'],
    verify: 'Submit a note or photo of the reset station.',
    penalty: 'VIT and AGI suffer from preventable setup drag.',
    reasoning: 'Environment is part of stamina.',
    minutes: 15,
    xpReward: 90,
    stake: 2,
    difficulty: 'easy',
    breakdown: ['Pick one station.', 'Reset it.', 'Capture proof.'],
    tags: ['environment', 'setup'],
  },
  {
    key: 'vit-pressure-budget',
    statKey: 'VIT',
    title: 'Pressure Budget',
    description: 'Reduce one overload source before working on {secondGoal}.',
    proofTypes: ['note'],
    verify: 'Submit a note naming what was reduced and why.',
    penalty: 'Pressure remains unbudgeted and failure risk rises.',
    reasoning: 'VIT is pressure capacity, not just toughness.',
    minutes: 20,
    xpReward: 105,
    stake: 3,
    difficulty: 'normal',
    breakdown: ['Name the overload.', 'Reduce one part.', 'Log the relief.'],
    tags: ['pressure', 'capacity'],
  },
  {
    key: 'vit-recovery-block',
    statKey: 'VIT',
    title: 'Recovery Block',
    description: 'Take a deliberate recovery block, then return with one action for {focus}.',
    proofTypes: ['timer', 'note'],
    verify: 'Submit recovery time and the action taken after it.',
    penalty: 'Recovery gives no reward if it does not reconnect to action.',
    reasoning: 'Recovery is strongest when it restores movement.',
    minutes: 30,
    xpReward: 115,
    stake: 3,
    difficulty: 'normal',
    breakdown: ['Recover deliberately.', 'Return once.', 'Record both parts.'],
    tags: ['recovery', 'return'],
  },
  {
    key: 'int-deep-work',
    statKey: 'INT',
    title: 'Silent Execution',
    description: 'Spend {minutes} minutes advancing {firstGoal}. No switching tasks.',
    proofTypes: ['timer', 'note'],
    verify: 'Submit a proof note and optional timer record.',
    penalty: 'XP decay and INT reduction for scattered focus.',
    reasoning: 'INT grows when a plan survives contact with time.',
    minutes: 45,
    xpReward: 125,
    stake: 3,
    difficulty: 'normal',
    breakdown: ['Choose one target.', 'Run the block.', 'Write what moved.'],
    tags: ['deep-work', 'focus'],
  },
  {
    key: 'int-map-next',
    statKey: 'INT',
    title: 'Next Map',
    description: 'Map the next three steps for {focus}, then complete the first step.',
    proofTypes: ['note', 'screenshot'],
    verify: 'Submit the three-step map and proof of step one.',
    penalty: 'INT gain is reduced if planning does not become action.',
    reasoning: 'The System rewards maps that produce movement.',
    minutes: 25,
    xpReward: 115,
    stake: 3,
    difficulty: 'normal',
    breakdown: ['Write three steps.', 'Do step one.', 'Mark the result.'],
    tags: ['planning', 'action'],
  },
  {
    key: 'int-study-rep',
    statKey: 'INT',
    title: 'Study Rep',
    description: 'Learn or review one thing that directly improves {secondGoal}.',
    proofTypes: ['note', 'screenshot'],
    verify: 'Submit a short summary and where you used it.',
    penalty: 'Knowledge does not count until captured.',
    reasoning: 'INT converts learning into usable leverage.',
    minutes: 30,
    xpReward: 105,
    stake: 2,
    difficulty: 'normal',
    breakdown: ['Pick one source.', 'Extract one lesson.', 'Apply or save it.'],
    tags: ['study', 'leverage'],
  },
  {
    key: 'int-debug-blocker',
    statKey: 'INT',
    title: 'Blocker Debug',
    description: 'Debug {blocker} with one written cause, one next test, and one action.',
    proofTypes: ['note'],
    verify: 'Submit the cause, test, and action.',
    penalty: 'The blocker stays active in memory.',
    reasoning: 'INT lowers repeat failure by naming the mechanism.',
    minutes: 20,
    xpReward: 100,
    stake: 2,
    difficulty: 'normal',
    breakdown: ['Name cause.', 'Choose test.', 'Take action.'],
    tags: ['blocker', 'debug'],
  },
  {
    key: 'int-plan-trim',
    statKey: 'INT',
    title: 'Plan Trim',
    description: 'Cut the plan for {thirdGoal} down to one action that can be proven today.',
    proofTypes: ['note'],
    verify: 'Submit the trimmed action and proof after doing it.',
    penalty: 'Over-planning keeps its MP tax.',
    reasoning: 'INT is clarity under constraint.',
    minutes: 18,
    xpReward: 90,
    stake: 2,
    difficulty: 'easy',
    breakdown: ['List the messy plan.', 'Pick one action.', 'Do it.'],
    tags: ['scope', 'clarity'],
  },
  {
    key: 'int-hard-focus',
    statKey: 'INT',
    title: 'Focus Trial',
    description: 'Run a 60 minute focus block for {focus} with one planned break point.',
    proofTypes: ['timer', 'note'],
    verify: 'Submit timer proof and a result note.',
    penalty: 'Hard focus reward is lost without a complete proof trail.',
    reasoning: 'Longer INT trials test attention control.',
    minutes: 60,
    xpReward: 160,
    stake: 4,
    difficulty: 'hard',
    breakdown: ['Set target.', 'Run block.', 'Record result and break point.'],
    tags: ['hard', 'deep-work'],
  },
  {
    key: 'sns-proof-check',
    statKey: 'SNS',
    title: 'Proof Check',
    description: 'Create one visible proof for {secondGoal}. Screenshot, photo, or note it.',
    proofTypes: ['note', 'photo', 'screenshot'],
    verify: 'Submit a note and optional photo or screenshot proof.',
    penalty: 'SNS reduction for missing proof.',
    reasoning: 'The System prioritizes proof over mood.',
    minutes: 15,
    xpReward: 105,
    stake: 3,
    difficulty: 'normal',
    breakdown: ['Choose the proof.', 'Capture it.', 'Label what it proves.'],
    tags: ['proof', 'capture'],
  },
  {
    key: 'sns-audit-log',
    statKey: 'SNS',
    title: 'Audit Log',
    description: 'Write a short audit of what helped or blocked {focus} today.',
    proofTypes: ['note'],
    verify: 'Submit a note with one help, one block, and one adjustment.',
    penalty: 'The System keeps weaker memory for tomorrow.',
    reasoning: 'SNS improves when the feedback loop is visible.',
    minutes: 12,
    xpReward: 80,
    stake: 1,
    difficulty: 'easy',
    breakdown: ['What helped.', 'What blocked.', 'What changes.'],
    tags: ['audit', 'memory'],
  },
  {
    key: 'sns-evidence-upgrade',
    statKey: 'SNS',
    title: 'Evidence Upgrade',
    description: 'Upgrade weak proof for {firstGoal} into clear proof someone else could understand.',
    proofTypes: ['note', 'photo', 'screenshot'],
    verify: 'Submit the upgraded proof and a one-line label.',
    penalty: 'Weak proof keeps the reward at risk.',
    reasoning: 'Better evidence makes local review fairer.',
    minutes: 20,
    xpReward: 110,
    stake: 3,
    difficulty: 'normal',
    breakdown: ['Find weak proof.', 'Add context.', 'Submit clear evidence.'],
    tags: ['proof', 'quality'],
  },
  {
    key: 'sns-risk-scan',
    statKey: 'SNS',
    title: 'Risk Scan',
    description: 'Scan the next 24 hours for one risk to {focus} and set one guard.',
    proofTypes: ['note'],
    verify: 'Submit the risk and guard.',
    penalty: 'Missed reset risk stays elevated.',
    reasoning: 'SNS sees the trap before the penalty lands.',
    minutes: 10,
    xpReward: 75,
    stake: 1,
    difficulty: 'easy',
    breakdown: ['Name risk.', 'Set guard.', 'Log when to check.'],
    tags: ['risk', 'guard'],
  },
  {
    key: 'sns-review-loop',
    statKey: 'SNS',
    title: 'Review Loop',
    description: 'Review one completed or failed quest and extract the next adjustment.',
    proofTypes: ['note'],
    verify: 'Submit the quest reviewed and the adjustment.',
    penalty: 'Repeated pattern remains uncorrected.',
    reasoning: 'SNS turns outcomes into system memory.',
    minutes: 15,
    xpReward: 85,
    stake: 2,
    difficulty: 'easy',
    breakdown: ['Pick quest.', 'Review outcome.', 'Set adjustment.'],
    tags: ['review', 'adjust'],
  },
  {
    key: 'sns-timer-trace',
    statKey: 'SNS',
    title: 'Timer Trace',
    description: 'Run a timed block for {thirdGoal} and record where attention drifted.',
    proofTypes: ['timer', 'note'],
    verify: 'Submit timer proof and a short drift note.',
    penalty: 'Attention drift remains invisible.',
    reasoning: 'SNS grows by detecting the real pattern.',
    minutes: 25,
    xpReward: 105,
    stake: 2,
    difficulty: 'normal',
    breakdown: ['Set timer.', 'Work.', 'Record drift and result.'],
    tags: ['timer', 'awareness'],
  },
  {
    key: 'cha-social-signal',
    statKey: 'CHA',
    title: 'Social Signal',
    description: 'Send one update, ask, or commitment related to {thirdGoal}.',
    proofTypes: ['note', 'screenshot'],
    verify: 'Submit proof note. Screenshot optional.',
    penalty: 'CHA growth reduced for today.',
    reasoning: 'Private effort compounds slower without an external signal.',
    minutes: 10,
    xpReward: 85,
    stake: 2,
    difficulty: 'normal',
    breakdown: ['Choose recipient or channel.', 'Send signal.', 'Record response or result.'],
    tags: ['social', 'signal'],
  },
  {
    key: 'cha-ask-loop',
    statKey: 'CHA',
    title: 'Ask Loop',
    description: 'Ask one specific question that can unblock {focus}.',
    proofTypes: ['note', 'screenshot'],
    verify: 'Submit the question and where it was sent or saved.',
    penalty: 'CHA loses growth when help is avoided.',
    reasoning: 'A precise ask converts isolation into information.',
    minutes: 15,
    xpReward: 95,
    stake: 2,
    difficulty: 'normal',
    breakdown: ['Name the block.', 'Write the ask.', 'Send or schedule it.'],
    tags: ['ask', 'unblock'],
  },
  {
    key: 'cha-report-out',
    statKey: 'CHA',
    title: 'Report Out',
    description: 'Report one completed action for {firstGoal} to a person, log, or public record.',
    proofTypes: ['note', 'screenshot'],
    verify: 'Submit the report text or screenshot.',
    penalty: 'The work stays invisible and CHA reward drops.',
    reasoning: 'Reporting builds accountability and identity.',
    minutes: 12,
    xpReward: 90,
    stake: 2,
    difficulty: 'easy',
    breakdown: ['Pick what to report.', 'Write it clearly.', 'Send or save it.'],
    tags: ['report', 'accountability'],
  },
  {
    key: 'cha-support-signal',
    statKey: 'CHA',
    title: 'Support Signal',
    description: 'Give useful support, feedback, or acknowledgement connected to {secondGoal}.',
    proofTypes: ['note', 'screenshot'],
    verify: 'Submit a note or screenshot of the support action.',
    penalty: 'CHA stays self-focused and earns less today.',
    reasoning: 'CHA grows through useful presence, not noise.',
    minutes: 10,
    xpReward: 80,
    stake: 1,
    difficulty: 'easy',
    breakdown: ['Choose person or place.', 'Give useful signal.', 'Record it.'],
    tags: ['support', 'presence'],
  },
  {
    key: 'cha-commitment-line',
    statKey: 'CHA',
    title: 'Commitment Line',
    description: 'Write one clear commitment for {focus} and place it where you will see it.',
    proofTypes: ['photo', 'note', 'screenshot'],
    verify: 'Submit the commitment line and where it is visible.',
    penalty: 'Commitment remains private and easier to ignore.',
    reasoning: 'CHA can make the next action socially real.',
    minutes: 8,
    xpReward: 70,
    stake: 1,
    difficulty: 'easy',
    breakdown: ['Write commitment.', 'Place it visibly.', 'Capture proof.'],
    tags: ['commitment', 'visibility'],
  },
  {
    key: 'cha-hard-conversation',
    statKey: 'CHA',
    title: 'Hard Conversation Prep',
    description: 'Prepare or send one hard but useful message related to {thirdGoal}.',
    proofTypes: ['note', 'screenshot'],
    verify: 'Submit the prepared or sent message.',
    penalty: 'CHA trial remains open until the message is faced.',
    reasoning: 'Hard communication is a high-pressure social rep.',
    minutes: 25,
    xpReward: 130,
    stake: 4,
    difficulty: 'hard',
    breakdown: ['Draft the message.', 'Make it specific.', 'Send or schedule it.'],
    tags: ['hard', 'communication'],
  },
];

const INTRO_QUESTS: QuestTemplate[] = [
  {
    key: 'intro-first-step',
    statKey: 'INT',
    title: 'First Step',
    description: 'Spend 10 minutes moving {firstGoal} forward. Stop when you have proof.',
    proofTypes: ['note', 'timer', 'photo'],
    verify: 'Submit one short note, timer, or photo.',
    penalty: 'No penalty spike. The first gate only needs proof.',
    reasoning: 'The first cycle should prove the loop before adding pressure.',
    minutes: 10,
    xpReward: 70,
    stake: 1,
    difficulty: 'easy',
    breakdown: ['Pick one tiny action.', 'Do ten minutes.', 'Submit proof.'],
    tags: ['intro', 'first'],
  },
  {
    key: 'intro-proof-mark',
    statKey: 'SNS',
    title: 'Proof Mark',
    description: 'Create one visible proof mark for {firstGoal}. A note is enough.',
    proofTypes: ['note', 'photo', 'screenshot'],
    verify: 'Submit one proof note. Photo or screenshot optional.',
    penalty: 'The System cannot learn without proof.',
    reasoning: 'The first local quest teaches proof before volume.',
    minutes: 5,
    xpReward: 60,
    stake: 1,
    difficulty: 'easy',
    breakdown: ['Make proof visible.', 'Label it.', 'Submit it.'],
    tags: ['intro', 'proof'],
  },
  {
    key: 'intro-body-ready',
    statKey: 'VIT',
    title: 'Body Ready',
    description: 'Do one body readiness action before your next {focus} block.',
    proofTypes: ['note', 'timer'],
    verify: 'Submit what you did and how long it took.',
    penalty: 'Low pressure intro cycle. Missing this only slows VIT gain.',
    reasoning: 'The gate opens cleaner when energy is not ignored.',
    minutes: 8,
    xpReward: 55,
    stake: 1,
    difficulty: 'easy',
    breakdown: ['Pick care action.', 'Complete it.', 'Log it.'],
    tags: ['intro', 'body'],
  },
];

const BOSS_BANK: BossTemplate[] = [
  {
    key: 'boss-deep-gate',
    statKey: 'INT',
    title: 'Boss Quest: Deep Gate',
    description: 'Move {focus} forward with one 90 minute focused work block and proof.',
    proofTypes: ['timer', 'note', 'screenshot'],
    verify: 'Submit note, timer record, and strongest available proof.',
    penalty: 'Heavy XP loss and trained stat reduction.',
    reasoning: 'Boss quests connect the week to the long-term target.',
    minutes: 90,
    xpReward: 360,
    stake: 5,
    difficulty: 'boss',
    breakdown: ['Set boss target.', 'Run the block.', 'Submit result proof.'],
    tags: ['boss', 'deep-work'],
  },
  {
    key: 'boss-proof-chain',
    statKey: 'SNS',
    title: 'Boss Quest: Proof Chain',
    description: 'Create a three-part proof chain for {firstGoal}: start, progress, and result.',
    proofTypes: ['note', 'photo', 'screenshot'],
    verify: 'Submit all three proof points with labels.',
    penalty: 'Boss reward fails if the chain is incomplete.',
    reasoning: 'A boss proof chain makes progress hard to fake and easy to learn from.',
    minutes: 60,
    xpReward: 330,
    stake: 5,
    difficulty: 'boss',
    breakdown: ['Capture start.', 'Capture progress.', 'Capture result.'],
    tags: ['boss', 'proof'],
  },
  {
    key: 'boss-output-wall',
    statKey: 'STR',
    title: 'Boss Quest: Output Wall',
    description: 'Finish and submit one meaningful deliverable for {focus}.',
    proofTypes: ['note', 'screenshot', 'photo'],
    verify: 'Submit final proof and a note explaining the deliverable.',
    penalty: 'Boss STR reward is lost if output is not visible.',
    reasoning: 'This is the weekly pressure test: work must become visible output.',
    minutes: 75,
    xpReward: 350,
    stake: 5,
    difficulty: 'boss',
    breakdown: ['Define deliverable.', 'Finish one version.', 'Submit output proof.'],
    tags: ['boss', 'output'],
  },
  {
    key: 'boss-accountability-gate',
    statKey: 'CHA',
    title: 'Boss Quest: Accountability Gate',
    description: 'Share a real progress update for {focus} and commit to the next checkpoint.',
    proofTypes: ['note', 'screenshot'],
    verify: 'Submit the update and the next checkpoint.',
    penalty: 'Boss CHA reward fails if the signal is not sent or recorded.',
    reasoning: 'A public or interpersonal checkpoint turns private pressure into structure.',
    minutes: 30,
    xpReward: 300,
    stake: 5,
    difficulty: 'boss',
    breakdown: ['Write update.', 'Send or record it.', 'Set next checkpoint.'],
    tags: ['boss', 'accountability'],
  },
];

export function buildLocalQuestDrafts(context: LocalQuestContext): LocalQuestDraft[] {
  const normalized = normalizeContext(context);
  const slots = buildSlotValues(normalized);

  if (normalized.introCycle) {
    return pickIntroDrafts(normalized, slots);
  }

  const targetCount = clampInt(normalized.questCount ?? 4, 2, 6);
  const bossInterval = clampInt(normalized.bossInterval ?? 7, 4, 14);
  const includeBoss = normalized.cycle > 1 && normalized.cycle % bossInterval === 0;
  const regularCount = includeBoss ? Math.max(1, targetCount) : targetCount;
  const statPlan = buildStatPlan(normalized, regularCount);
  const usedTemplateKeys = new Set<string>();
  const drafts = statPlan.map((statKey, index) =>
    buildDraftFromTemplate(
      pickTemplate(normalized, statKey, index, usedTemplateKeys),
      normalized,
      slots,
      index,
    ),
  );

  if (includeBoss) {
    drafts.push(buildDraftFromTemplate(pickBossTemplate(normalized), normalized, slots, drafts.length));
  }

  return drafts;
}

export function localQuestDraftToGeneratedInput(
  draft: LocalQuestDraft,
  id?: string,
): LocalGeneratedQuestInput {
  return {
    ...(id ? { id } : {}),
    title: draft.title,
    description: draft.description,
    stat_key: draft.statKey,
    difficulty: draft.difficulty,
    xp_reward: draft.xpReward,
    stake: draft.stake,
    verification_requirements: [draft.verify],
    ai_reasoning: draft.reasoning,
    ...(draft.rewardProfile
      ? {
          reward_profile: {
            stat_allocation: draft.rewardProfile.statAllocation,
            skill_focus: draft.rewardProfile.skillFocus,
            title_signal: draft.rewardProfile.titleSignal,
            reward_style: draft.rewardProfile.rewardStyle,
            reason: draft.rewardProfile.reason,
          },
        }
      : {}),
  };
}

export function buildLocalGeneratedQuestInputs(context: LocalQuestContext): LocalGeneratedQuestInput[] {
  return buildLocalQuestDrafts(context).map((draft, index) =>
    localQuestDraftToGeneratedInput(draft, `cycle-${Math.max(1, Math.trunc(context.cycle))}-quest-${index + 1}`),
  );
}

function normalizeContext(context: LocalQuestContext): Required<Pick<LocalQuestContext, 'profile' | 'cycle' | 'stats'>> &
  Omit<LocalQuestContext, 'profile' | 'cycle' | 'stats'> {
  return {
    ...context,
    cycle: Math.max(1, Math.trunc(context.cycle || 1)),
    profile: {
      focus: sanitizeText(context.profile.focus, 'main goal'),
      goals: context.profile.goals.map((goal) => sanitizeText(goal, '')).filter(Boolean).slice(0, 5),
      dailyMinutes: clampInt(context.profile.dailyMinutes ?? 45, 5, 240),
      proofStyle: normalizeProofStyle(context.profile.proofStyle),
    },
    stats: mergeStats(context.stats),
    memory: normalizeMemory(context.memory),
  };
}

function pickIntroDrafts(context: LocalQuestContext, slots: SlotValues): LocalQuestDraft[] {
  const count = clampInt(context.questCount ?? 2, 1, 3);
  const seed = buildSeed(context);
  const start = positiveModulo(seed, INTRO_QUESTS.length);

  return Array.from({ length: count }, (_, index) => {
    const template = INTRO_QUESTS[(start + index) % INTRO_QUESTS.length];
    return buildDraftFromTemplate(template, context, slots, index);
  });
}

function buildStatPlan(context: LocalQuestContext, count: number): LocalStatKey[] {
  const memory = context.memory;
  const strongest = memory?.strongestStat ?? getStrongestStat(context.stats);
  const weakest = memory?.weakestStat ?? getWeakestStat(context.stats);
  const preferred = normalizeStatList(memory?.preferredQuestStats ?? []);
  const avoided = normalizeStatList([
    ...(memory?.avoidedQuestStats ?? []),
    ...(memory?.repeatedFailures ?? []),
  ]);
  const dayOffset = positiveModulo(context.cycle - 1, STAT_KEYS.length);
  const rotation = rotate(STAT_KEYS, dayOffset);
  const focusStat = inferFocusStat(context.profile.focus, context.profile.goals);
  const planned = uniqueStats([
    focusStat,
    weakest,
    ...preferred,
    rotation[0],
    rotation[1],
    strongest,
    ...rotation,
  ]);
  const softened = planned.sort((a, b) => avoidedWeight(a, avoided) - avoidedWeight(b, avoided));

  return fillStats(softened, count);
}

function pickTemplate(
  context: LocalQuestContext,
  statKey: LocalStatKey,
  index: number,
  usedTemplateKeys: Set<string>,
): QuestTemplate {
  const statTemplates = QUEST_BANK.filter((template) => template.statKey === statKey);
  const seed = buildSeed(context) + index * 17 + statKey.charCodeAt(0);
  const ordered = rotate(statTemplates, positiveModulo(seed + context.cycle, statTemplates.length));
  const byArc = ordered.sort((a, b) => templateScore(context, a, index) - templateScore(context, b, index));
  const selected = byArc.find((template) => !usedTemplateKeys.has(template.key)) ?? byArc[0];
  usedTemplateKeys.add(selected.key);
  return selected;
}

function pickBossTemplate(context: LocalQuestContext): BossTemplate {
  const strongest = context.memory?.strongestStat ?? getStrongestStat(context.stats);
  const focusStat = inferFocusStat(context.profile.focus, context.profile.goals);
  const desired = context.cycle % 14 === 0 ? strongest : focusStat;
  const candidates = BOSS_BANK.filter((template) => template.statKey === desired);
  const pool = candidates.length > 0 ? candidates : BOSS_BANK;
  return pool[positiveModulo(buildSeed(context) + context.cycle, pool.length)];
}

function buildDraftFromTemplate(
  template: QuestTemplate | BossTemplate,
  context: LocalQuestContext,
  slots: SlotValues,
  index: number,
): LocalQuestDraft {
  const proofTypes = tuneProofTypes(template.proofTypes, context.profile.proofStyle, context.memory?.preferredProofTypes);
  const difficulty = tuneDifficulty(template, context);
  const statAllocation = buildStatAllocation(template.statKey, context.memory?.weakestStat);
  const arc = ARC_NAMES[positiveModulo(context.cycle - 1, ARC_NAMES.length)];

  return {
    title: template.title,
    description: renderTemplate(template.description, { ...slots, minutes: String(scaleMinutes(template.minutes, context)) }),
    statKey: template.statKey,
    xpReward: scaleXp(template.xpReward, difficulty, context),
    stake: tuneStake(template.stake, difficulty, context),
    verify: proofTypesToVerify(proofTypes, renderTemplate(template.verify, slots)),
    penalty: template.penalty,
    reasoning: buildReasoning(template, context, arc),
    difficulty,
    proofTypes,
    breakdown: template.breakdown.map((step) => renderTemplate(step, slots)),
    rewardProfile: {
      statAllocation,
      titleSignal: `${template.statKey} ${arc}`,
      rewardStyle: template.difficulty === 'boss' ? 'boss-clear' : template.tags[0],
      reason: `${template.statKey} quest selected by local deterministic library.`,
    },
    localLibraryId: `${template.key}:${context.cycle}:${index}`,
    arc,
  };
}

function buildReasoning(template: QuestTemplate | BossTemplate, context: LocalQuestContext, arc: string): string {
  const memory = context.memory;
  const memoryReason = memory?.proofQualityTrend === 'weak'
    ? ' Proof quality is weak, so verification is explicit.'
    : memory?.motivatingTone === 'recovery'
    ? ' Recovery tone active, so the action stays bounded.'
    : '';

  return `${template.reasoning} Arc ${arc}, cycle ${context.cycle}.${memoryReason}`;
}

function tuneDifficulty(
  template: QuestTemplate | BossTemplate,
  context: LocalQuestContext,
): LocalQuestDifficulty {
  if (template.difficulty === 'boss') {
    return 'boss';
  }

  const dailyMinutes = context.profile.dailyMinutes ?? 45;
  const avoided = normalizeStatList([
    ...(context.memory?.avoidedQuestStats ?? []),
    ...(context.memory?.repeatedFailures ?? []),
  ]);

  if (context.memory?.motivatingTone === 'recovery' && template.difficulty === 'hard') {
    return 'normal';
  }
  if (avoided.includes(template.statKey) && template.difficulty === 'hard') {
    return 'normal';
  }
  if (dailyMinutes < 25 && template.difficulty === 'normal') {
    return 'easy';
  }
  if (dailyMinutes >= 75 && template.difficulty === 'normal' && template.stake >= 3 && context.cycle % 3 === 0) {
    return 'hard';
  }

  return template.difficulty;
}

function tuneStake(stake: number, difficulty: LocalQuestDifficulty, context: LocalQuestContext): number {
  const base = difficulty === 'boss' ? Math.max(5, stake) : stake;
  const recoveryReduction = context.memory?.motivatingTone === 'recovery' && difficulty !== 'boss' ? 1 : 0;
  return clampInt(base - recoveryReduction, 1, difficulty === 'boss' ? 6 : 4);
}

function scaleMinutes(minutes: number, context: LocalQuestContext): number {
  const dailyMinutes = context.profile.dailyMinutes ?? 45;
  if (minutes > dailyMinutes && minutes < 75) {
    return Math.max(8, Math.round(dailyMinutes * 0.75));
  }
  return minutes;
}

function scaleXp(baseXp: number, difficulty: LocalQuestDifficulty, context: LocalQuestContext): number {
  const recoveryReduction = context.memory?.motivatingTone === 'recovery' && difficulty !== 'boss' ? 10 : 0;
  const xp = baseXp - recoveryReduction;

  if (difficulty === 'easy') return clampInt(xp, 50, 110);
  if (difficulty === 'normal') return clampInt(xp, 80, 150);
  if (difficulty === 'hard') return clampInt(xp, 120, 220);
  return clampInt(xp, 250, 420);
}

function buildSlotValues(context: LocalQuestContext): SlotValues {
  const goals = context.profile.goals.filter(Boolean);
  const focus = sanitizeText(context.profile.focus, 'main goal');
  const firstGoal = goals[0] ?? focus;
  const secondGoal = goals[1] ?? 'daily discipline';
  const thirdGoal = goals[2] ?? 'visible progress';
  const blocker = context.memory?.blockers?.find(Boolean) ?? 'the current blocker';
  const proofNoun = proofStyleToNoun(context.profile.proofStyle);

  return {
    focus,
    firstGoal,
    secondGoal,
    thirdGoal,
    blocker,
    proofNoun,
    minutes: String(context.profile.dailyMinutes ?? 45),
  };
}

function renderTemplate(template: string, slots: SlotValues): string {
  return template.replace(/\{([a-zA-Z]+)\}/g, (match, key: keyof SlotValues) => slots[key] ?? match);
}

function proofTypesToVerify(proofTypes: LocalProofType[], fallback: string): string {
  if (proofTypes.length === 0) {
    return fallback;
  }

  const labels = proofTypes.map((type) => {
    if (type === 'screenshot') return 'screenshot';
    if (type === 'timer') return 'timer record';
    if (type === 'photo') return 'photo';
    return 'note';
  });

  return `Submit ${joinHuman(labels)}. ${fallback}`;
}

function tuneProofTypes(
  baseProofTypes: LocalProofType[],
  proofStyle?: LocalProofStyle,
  preferredProofTypes?: LocalProofType[],
): LocalProofType[] {
  const styleProof = proofStyle && proofStyle !== 'mixed' ? [proofStyle] : [];
  const preferred = preferredProofTypes ?? [];
  return uniqueProofTypes([...preferred, ...styleProof, ...baseProofTypes]).slice(0, 3);
}

function buildStatAllocation(
  primary: LocalStatKey,
  weakest?: LocalStatKey,
): Partial<Record<LocalStatKey, number>> {
  return weakest && weakest !== primary
    ? { [primary]: 1, [weakest]: 1 }
    : { [primary]: 2 };
}

function templateScore(context: LocalQuestContext, template: QuestTemplate, index: number): number {
  const arcDay = positiveModulo(context.cycle + index, ARC_NAMES.length);
  const tagScore = template.tags.some((tag) => ARC_NAMES[arcDay].toLowerCase().includes(tag)) ? -5 : 0;
  const hardPenalty = context.memory?.motivatingTone === 'recovery' && template.difficulty === 'hard' ? 10 : 0;
  const seedTieBreak = positiveModulo(hashString(`${template.key}:${context.cycle}:${index}`), 7);
  return tagScore + hardPenalty + seedTieBreak;
}

function inferFocusStat(focus: string, goals: string[]): LocalStatKey {
  const text = `${focus} ${goals.join(' ')}`.toLowerCase();

  if (/\b(workout|gym|run|walk|strength|fitness|body|health|sport)\b/.test(text)) return 'VIT';
  if (/\b(build|ship|finish|execute|sales|business|launch|produce)\b/.test(text)) return 'STR';
  if (/\b(fast|speed|habit|routine|start|momentum|quick)\b/.test(text)) return 'AGI';
  if (/\b(study|learn|code|write|exam|research|plan|focus|school)\b/.test(text)) return 'INT';
  if (/\b(track|proof|review|audit|content|observe|journal)\b/.test(text)) return 'SNS';
  if (/\b(network|social|team|client|message|post|speak|community)\b/.test(text)) return 'CHA';

  return 'INT';
}

function getStrongestStat(stats: LocalQuestStat[]): LocalStatKey {
  return [...stats].sort((a, b) => b.value - a.value)[0]?.key ?? 'INT';
}

function getWeakestStat(stats: LocalQuestStat[]): LocalStatKey {
  return [...stats].sort((a, b) => a.value - b.value)[0]?.key ?? 'SNS';
}

function mergeStats(stats: LocalQuestStat[]): LocalQuestStat[] {
  return STAT_KEYS.map((key) => ({
    key,
    value: Number.isFinite(stats.find((stat) => stat.key === key)?.value)
      ? Number(stats.find((stat) => stat.key === key)?.value)
      : 1,
  }));
}

function normalizeMemory(memory?: LocalQuestMemory): LocalQuestMemory | undefined {
  if (!memory) {
    return undefined;
  }

  return {
    strongestStat: normalizeStat(memory.strongestStat),
    weakestStat: normalizeStat(memory.weakestStat),
    preferredQuestStats: normalizeStatList(memory.preferredQuestStats ?? []),
    avoidedQuestStats: normalizeStatList(memory.avoidedQuestStats ?? []),
    repeatedFailures: normalizeStatList(memory.repeatedFailures ?? []),
    preferredProofTypes: uniqueProofTypes(memory.preferredProofTypes ?? []),
    proofQualityTrend: memory.proofQualityTrend,
    motivatingTone: memory.motivatingTone,
    failureReasons: memory.failureReasons?.filter((reason) => typeof reason === 'string').slice(0, 5),
    blockers: memory.blockers?.map((blocker) => sanitizeText(blocker, '')).filter(Boolean).slice(0, 5),
  };
}

function normalizeStatList(stats: LocalStatKey[]): LocalStatKey[] {
  return uniqueStats(stats.map(normalizeStat).filter((stat): stat is LocalStatKey => Boolean(stat)));
}

function normalizeStat(stat?: LocalStatKey): LocalStatKey | undefined {
  return stat && STAT_KEYS.includes(stat) ? stat : undefined;
}

function normalizeProofStyle(style?: LocalProofStyle): LocalProofStyle {
  return style === 'note' || style === 'photo' || style === 'timer' || style === 'mixed' ? style : 'mixed';
}

function uniqueStats(stats: Array<LocalStatKey | undefined>): LocalStatKey[] {
  return Array.from(new Set(stats.filter((stat): stat is LocalStatKey => Boolean(stat))));
}

function uniqueProofTypes(proofTypes: LocalProofType[]): LocalProofType[] {
  const valid: LocalProofType[] = ['note', 'photo', 'timer', 'screenshot'];
  return Array.from(new Set(proofTypes.filter((type) => valid.includes(type))));
}

function fillStats(stats: LocalStatKey[], count: number): LocalStatKey[] {
  const output = [...stats];
  let index = 0;

  while (output.length < count) {
    output.push(STAT_KEYS[index % STAT_KEYS.length]);
    index += 1;
  }

  return output.slice(0, count);
}

function avoidedWeight(stat: LocalStatKey, avoidedStats: LocalStatKey[]): number {
  return avoidedStats.includes(stat) ? 2 : 0;
}

function rotate<T>(items: T[], offset: number): T[] {
  if (items.length === 0) {
    return [];
  }

  const normalized = positiveModulo(offset, items.length);
  return [...items.slice(normalized), ...items.slice(0, normalized)];
}

function buildSeed(context: LocalQuestContext): number {
  return hashString([
    context.profile.focus,
    context.profile.goals.join('|'),
    context.cycle,
    context.memory?.strongestStat ?? '',
    context.memory?.weakestStat ?? '',
    context.memory?.proofQualityTrend ?? '',
  ].join(':'));
}

function hashString(value: string): number {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }

  return Math.max(min, Math.min(max, Math.trunc(value)));
}

function sanitizeText(value: string, fallback: string): string {
  const trimmed = value.replace(/\s+/g, ' ').trim();
  return trimmed.length > 0 ? trimmed.slice(0, 96) : fallback;
}

function proofStyleToNoun(style?: LocalProofStyle): string {
  if (style === 'photo') return 'photo';
  if (style === 'timer') return 'timer record';
  if (style === 'note') return 'note';
  return 'proof';
}

function joinHuman(items: string[]): string {
  if (items.length <= 1) {
    return items[0] ?? 'proof';
  }

  if (items.length === 2) {
    return `${items[0]} or ${items[1]}`;
  }

  return `${items.slice(0, -1).join(', ')}, or ${items[items.length - 1]}`;
}
