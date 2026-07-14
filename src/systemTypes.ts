export type StatKey = 'STR' | 'AGI' | 'VIT' | 'INT' | 'SNS' | 'CHA';

export type QuestStatus = 'pending' | 'complete' | 'failed';

export type QuestDifficulty = 'easy' | 'normal' | 'hard' | 'boss';

export type ProofDecision = 'accepted' | 'rejected' | 'needs_more_evidence' | 'not_submitted';

export type LogType = 'SYS' | 'ACK' | 'ERR' | 'AI' | 'RANK' | 'USER';

export type TabKey = 'Status' | 'Quests' | 'Skills' | 'Log' | 'Chat' | 'Settings';

export type StoredProofQuality = 'accepted_strong' | 'accepted_weak' | 'needs_more_detail' | 'rejected';

export type SkillKey = string;

export type SystemPersonaKey = 'MONARCH' | 'TACTICIAN' | 'MENTOR' | 'RIVAL';
export type BaselineKey = 'beginner' | 'intermediate' | 'advanced';
export type PressureLevel = 'low' | 'standard' | 'hard';
export type ProofStyle = 'note' | 'photo' | 'timer' | 'mixed';
export type ProofType = 'note' | 'photo' | 'timer' | 'screenshot';
export type ProofMode = 'declaration' | 'self_check' | 'note' | 'timer' | 'photo' | 'screenshot' | 'mixed';
export type ProofReviewMode = 'auto_accept' | 'coach' | 'strict';
export type QuestProofPolicy = {
  mode: ProofMode;
  noteRequired: boolean;
  attachmentRequired: boolean;
  timerRequired: boolean;
  reviewMode: ProofReviewMode;
};
export type MotivatingTone = 'firm' | 'steady' | 'recovery' | 'urgent';
export type FailureReason = 'proof_rejected' | 'missed_reset' | 'quest_too_large' | 'boss_gate';
export type ProofEvidenceType = 'image';
export type ProofEvidenceUploadStatus = 'local' | 'uploading' | 'uploaded' | 'failed';

export type Profile = {
  name: string;
  focus: string;
  goals: string[];
  systemPersona: SystemPersonaKey;
  baseline: BaselineKey;
  pressureLevel: PressureLevel;
  dailyMinutes: number;
  proofStyle: ProofStyle;
};

export type Stat = {
  key: StatKey;
  label: string;
  value: number;
};

export type Quest = {
  id: string;
  title: string;
  description: string;
  statKey: StatKey;
  xpReward: number;
  stake: number;
  verify: string;
  penalty: string;
  reasoning: string;
  status: QuestStatus;
  difficulty: QuestDifficulty;
  dueAt: number;
  proofDecision: ProofDecision;
  proofPolicy?: QuestProofPolicy;
  proofNote?: string;
  timerSeconds?: number;
  proofQuality?: StoredProofQuality;
  suggestedNextProof?: string;
  proofSource?: 'ai' | 'local' | 'local_rule' | 'legacy';
  proofSubmissionId?: string;
  proofAttemptCount?: number;
  proofPhotoPath?: string;
  hasLocalPhoto?: boolean;
  proofEvidenceItems?: ProofEvidenceItem[];
  proofEvidenceCount?: number;
  proofReviewedAt?: number;
  breakdown?: string[];
  rewardProfile?: AiRewardProfile;
};

export type AiRewardProfile = {
  statAllocation?: Partial<Record<StatKey, number>>;
  skillFocus?: SkillKey;
  titleSignal?: string;
  rewardStyle?: string;
  reason?: string;
};

export type QuestCompletionProof = {
  decision?: ProofDecision;
  note?: string;
  timerSeconds?: number;
  quality?: StoredProofQuality;
  suggestedNextProof?: string;
  reviewSource?: 'ai' | 'local' | 'local_rule' | 'legacy';
  proofSubmissionId?: string;
  attemptNumber?: number;
  photoPath?: string;
  hasLocalPhoto?: boolean;
  evidenceItems?: ProofEvidenceItem[];
  evidenceCount?: number;
  reviewedAt?: number;
};

export type ProofEvidenceItem = {
  id: string;
  type: ProofEvidenceType;
  local_uri?: string;
  storage_path?: string;
  uploaded: boolean;
  local_only: boolean;
  upload_status: ProofEvidenceUploadStatus;
  source: 'camera' | 'library';
  picked_at: number;
  width?: number;
  height?: number;
  file_name?: string;
  file_size?: number;
  mime_type?: string;
  upload_error?: string;
};

export type GeneratedQuestInput = {
  id?: string;
  title: string;
  description: string;
  goal_source?: 'focus' | 'side_goal' | 'body_or_weak_stat' | 'focus_support';
  stat_key: StatKey;
  difficulty: QuestDifficulty;
  xp_reward: number;
  stake: number;
  verification_requirements: string[];
  proof_policy?: QuestProofPolicy;
  ai_reasoning: string;
  due_at?: string;
  reward_profile?: {
    stat_allocation?: Partial<Record<StatKey, number>>;
    skill_focus?: string;
    title_signal?: string;
    reward_style?: string;
    reason?: string;
  };
};

export type Skill = {
  key: SkillKey;
  name: string;
  icon: string;
  level: number;
  maxLevel: number;
  unlocked: boolean;
  type: 'active' | 'passive';
  mpCost: number;
  cd: string;
  cooldownHours: number;
  cooldownUntil: number | null;
  unlockRequirement: string;
  desc: string;
  origin?: 'core' | 'system' | 'ai';
};

export type SystemPersona = {
  key: SystemPersonaKey;
  name: string;
  archetype: string;
  tone: string;
  chatDirective: string;
  questDirective: string;
};

export type SystemProtocol = {
  version: 1;
  playerClass: string;
  currentArc: string;
  hiddenTrial: string;
  statDoctrine: string;
  rankPath: string[];
  questDoctrine: string[];
  rewardDoctrine: string[];
  penaltyDoctrine: string[];
  proofRules: string[];
  skillTreeFocus: string[];
  systemVoice: string;
  safetyLimits: string[];
  tokenBudget: {
    protocolMaxBytes: number;
    snapshotMaxBytes: number;
    eventMaxBytes: number;
    totalMaxBytes: number;
  };
  updatedAt: number;
};

export type SystemEventType =
  | 'quest_completed'
  | 'level_up'
  | 'title_unlocked'
  | 'daily_reset'
  | 'proof_reviewed'
  | 'daily_clear';

export type SystemProtocolPatch = Partial<Pick<
  SystemProtocol,
  'currentArc' | 'hiddenTrial' | 'questDoctrine' | 'skillTreeFocus' | 'systemVoice'
>>;

export type SystemDirective = {
  notificationTitle: string;
  systemMessage: string;
  nextAction: string;
  unlockHint: string;
  protocolPatch?: SystemProtocolPatch;
};

export type SystemRewardFlavor = {
  kind: 'title' | 'skill';
  key: string;
  name?: string;
  icon?: string;
  desc?: string;
  effect?: string;
};

export type SystemEvolutionFlavor = {
  kind: 'class' | 'skill';
  key: string;
  name?: string;
  icon?: string;
  desc?: string;
  effect?: string;
  branch?: string;
};

export type SystemEvolutionCandidate = {
  kind: 'class' | 'skill';
  key: string;
  trigger: string;
  fallback: {
    name: string;
    icon?: string;
    desc: string;
    effect?: string;
    branch?: string;
  };
};

export type BossGateFlavor = {
  key: string;
  title?: string;
  description?: string;
  verify?: string;
  reasoning?: string;
};

export type BossGateFlavorCandidate = {
  key: string;
  trigger: string;
  fallback: {
    title: string;
    description: string;
    verify: string;
    reasoning: string;
  };
};

export type AiPayloadTask = 'generate_quests' | 'chat' | 'review_proof' | 'director_update';

export type AiPayloadEvent = {
  type: string | SystemEventType;
  summary: string;
  questId?: string;
  proofDecision?: ProofDecision;
  xpDelta?: number;
};

export type StatBand = {
  label: 'Dormant' | 'Novice' | 'Trained' | 'Adept' | 'Elite' | 'Master';
  range: string;
  description: string;
};

export type TitleKey = string;

export type Title = {
  key: TitleKey;
  name: string;
  icon?: string;
  unlocked: boolean;
  desc: string;
  effect: string;
  effectType?: 'mechanical' | 'identity' | 'flavor';
  origin?: 'core' | 'system' | 'ai';
};

export type TitleProgress = {
  current: number;
  target: number;
  label: string;
  complete: boolean;
};

export type ActiveEffects = {
  shieldCharges: number;
  overdriveCharges: number;
};

export type LevelAllocation = {
  id: string;
  level: number;
  statPoints: number;
  skillPoints: number;
  completed: boolean;
};

export type AllocationInput = {
  stats: Partial<Record<StatKey, number>>;
  skillKey?: SkillKey;
  skillKeys?: SkillKey[];
};

export type PenaltyDetails = {
  questCount: number;
  xpLost: number;
  statLosses: Array<{ key: StatKey; amount: number }>;
  reason: 'daily_reset' | 'quest_failed';
  at: number;
};

export type RecoveryPlan = {
  id: string;
  reason: PenaltyDetails['reason'];
  createdAt: number;
  failedQuestIds: string[];
  failedQuestTitles: string[];
  focusStats: StatKey[];
  severity: 'minor' | 'standard' | 'critical';
  requiredCompletions: number;
  completedQuestIds: string[];
  suggestedSkillKeys: SkillKey[];
  nextAction: string;
  steps: string[];
};

export type AiMemory = {
  bestCompletionHour: number | null;
  repeatedFailures: string[];
  preferredQuestStats: StatKey[];
  avoidedQuestStats: StatKey[];
  preferredProofTypes: ProofType[];
  motivatingTone: MotivatingTone;
  failureReasons: FailureReason[];
  proofQualityTrend: 'unknown' | 'weak' | 'steady' | 'strong';
  strongestStat: StatKey;
  weakestStat: StatKey;
  blockers: string[];
  completedHours: number[];
};

export type SystemMemorySummary = {
  bestCompletionTime: string;
  strongestHabit: string;
  repeatedBlocker: string;
  preferredProof: string;
};

export type LogEntry = {
  id: string;
  type: LogType;
  text: string;
  timestamp: number;
};

export type GameState = {
  profile: Profile | null;
  systemProtocol: SystemProtocol;
  stats: Stat[];
  skills: Skill[];
  titles: Title[];
  activeEffects: ActiveEffects;
  quests: Quest[];
  logs: LogEntry[];
  level: number;
  rank: string;
  xp: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  stamina: number;
  maxStamina: number;
  equippedTitleKey: TitleKey | null;
  activeTab: TabKey;
  scanComplete: boolean;
  questCycle: number;
  dailyResetHour: number;
  timezoneOffsetMinutes: number;
  unallocatedStatPoints: number;
  unallocatedSkillPoints: number;
  pendingAllocation: LevelAllocation | null;
  dailyStreak: number;
  proofStreak: number;
  bossStreak: number;
  completedCycles: number;
  failedQuestCount: number;
  respecCredits: number;
  aiMemory: AiMemory;
  lastResetAt: number | null;
  lastTickAt: number | null;
  lastQuestGenAt: number | null;
  lastDailyClearAt: number | null;
  bootShown: boolean;
  lastPenalty: PenaltyDetails | null;
  recoveryPlan: RecoveryPlan | null;
  lastDirective: SystemDirective | null;
};
