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

export type LocalQuestArcPlan = {
  key: string;
  name: string;
  week: number;
  cycleInWeek: number;
  isLongTail: boolean;
  preferredTags: string[];
  reason: string;
  verifySignal: string;
  titleSignal: string;
};

export type LocalQuestFailureEvent = {
  key: string;
  statKey: LocalStatKey;
  preferredTags: string[];
  reason: string;
  verifySignal: string;
  titleSignal: string;
};

export type LocalQuestContext = {
  profile: LocalQuestProfile;
  cycle: number;
  stats: LocalQuestStat[];
  recentPath?: string;
  recentPathDescription?: string;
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
  proof_policy: QuestProofPolicy;
  ai_reasoning: string;
  reward_profile?: {
    stat_allocation?: Partial<Record<LocalStatKey, number>>;
    skill_focus?: string;
    title_signal?: string;
    reward_style?: string;
    reason?: string;
  };
};

export type QuestTemplate = {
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

export type BossTemplate = Omit<QuestTemplate, 'difficulty'> & {
  difficulty: 'boss';
};

export type SlotValues = {
  focus: string;
  firstGoal: string;
  secondGoal: string;
  thirdGoal: string;
  blocker: string;
  proofNoun: string;
  minutes: string;
};
import type { QuestProofPolicy } from './systemTypes';
