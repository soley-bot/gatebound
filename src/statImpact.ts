import type { StatKey } from './system';

export type StatImpact = {
  key: StatKey;
  short: string;
  quest: string;
  skill: string;
  title: string;
  memory: string;
  penalty: string;
};

const statImpacts: Record<StatKey, StatImpact> = {
  STR: {
    key: 'STR',
    short: 'Execution, effort, hard pushes.',
    quest: 'High STR reduces Stamina cost on STR, hard, and boss quests and adds a small XP edge on heavy work.',
    skill: 'Improves Overdrive-style pressure rewards and makes hard clears cheaper to finish.',
    title: 'Repeated STR quest clears help execution-flavored titles and class flavor appear.',
    memory: 'The System may remember STR quests as your strongest habit when you complete them often.',
    penalty: 'STR does not reduce penalties directly; it mainly helps reward and quest direction.',
  },
  AGI: {
    key: 'AGI',
    short: 'Speed, cooldown, restart pace.',
    quest: 'High AGI reduces Stamina cost on easy and normal quests, especially quick restart work.',
    skill: 'Lowers active skill cooldowns, so tools become ready sooner.',
    title: 'Fast recovery and repeated clears can support momentum-flavored title signals.',
    memory: 'The System uses AGI clears as evidence that quick-start work is reliable for you.',
    penalty: 'AGI does not reduce missed-quest penalties directly; it helps you recover faster.',
  },
  VIT: {
    key: 'VIT',
    short: 'HP, pressure, penalty resistance.',
    quest: 'More VIT signals that health, sleep, energy, and consistency quests matter.',
    skill: 'Supports Shield, improves pressure tolerance, and adds Stamina recovery at higher values.',
    title: 'Failure recovery and VIT patterns can help recovery-style titles form.',
    memory: 'The System watches VIT to detect whether body and energy are blocking progress.',
    penalty: 'Higher VIT reduces XP/stat penalty pressure from missed quests.',
  },
  INT: {
    key: 'INT',
    short: 'Planning, focus, MP efficiency.',
    quest: 'More INT signals that study, work, planning, and focused execution quests fit you.',
    skill: 'Lowers MP cost for active skills, so System tools are cheaper to use.',
    title: 'Clear planning and repeated proof can support strategist/class flavor signals.',
    memory: 'The System uses INT clears to learn that planning and focus are stable strengths.',
    penalty: 'INT does not reduce penalties directly; it prevents waste by making skills cheaper.',
  },
  SNS: {
    key: 'SNS',
    short: 'Proof, awareness, deadline control.',
    quest: 'High SNS makes strong accepted proof worth extra XP, so better evidence changes rewards.',
    skill: 'Improves Breakdown and Time Extend style control through clearer steps and deadlines.',
    title: 'Strong proof patterns can help proof-focused titles and passive System skills appear.',
    memory: 'The System uses SNS to learn proof quality, blockers, and what needs clearer evidence.',
    penalty: 'SNS does not reduce penalties directly; it helps avoid misses by making proof clearer.',
  },
  CHA: {
    key: 'CHA',
    short: 'Communication and accountability.',
    quest: 'More CHA signals that social, reporting, asking, and accountability quests fit you.',
    skill: 'CHA restores HP/MP/Stamina after CHA quest clears, rewarding accountability loops directly.',
    title: 'Accountability streaks can support social and presence-flavored title signals.',
    memory: 'The System uses CHA clears to learn that outside accountability helps you finish.',
    penalty: 'CHA does not reduce penalties directly; it helps create quests that add accountability.',
  },
};

export function getStatImpact(key: StatKey) {
  return statImpacts[key];
}
