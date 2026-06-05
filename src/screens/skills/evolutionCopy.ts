import {
  getClassPathSignal,
  type GameState,
} from '../../system';

type TitleItem = GameState['titles'][number];
type SkillItem = GameState['skills'][number];

export function getClassEvolutionSignal(game: GameState) {
  const classSignal = getClassPathSignal(game);

  if (classSignal.badge === 'SYSTEM EVOLVED') {
    return {
      badge: 'SYSTEM EVOLVED',
      name: classSignal.name,
      arc: classSignal.arc,
      summary: classSignal.summary,
      next: game.systemProtocol.skillTreeFocus.find((item) => !item.toLowerCase().startsWith('class path:')) ?? classSignal.next,
      clues: classSignal.clues,
    };
  }

  if (classSignal.badge === 'PATH OPEN') {
    return {
      badge: 'PATH OPEN',
      name: classSignal.name,
      arc: classSignal.arc,
      summary: classSignal.summary,
      next: classSignal.next,
      clues: classSignal.clues,
    };
  }

  return {
    badge: 'FORMING',
    name: classSignal.name,
    arc: classSignal.arc,
    summary: classSignal.summary,
    next: classSignal.next,
    clues: classSignal.clues,
  };
}

export function getTitleEvolutionBadge(title: TitleItem) {
  if (!title.unlocked) return 'HIDDEN';
  if (title.key.startsWith('SYS_CLASS_')) return title.origin === 'ai' ? 'SYSTEM CLASS' : 'CLASS';
  if (title.origin === 'ai') return 'SYSTEM TITLE';
  if (title.origin === 'system') return 'SYSTEM';
  return 'OWNED';
}

export function getTitleEvolutionLine(title: TitleItem) {
  if (!title.unlocked) return null;
  if (title.key.startsWith('SYS_CLASS_')) return 'Class path unlocked from repeated proof.';
  if (title.origin === 'ai') return 'The System shaped this title from your pattern.';
  if (title.origin === 'system') return 'Reward shaped by your recent actions.';
  return title.effect;
}

export function getTitleEvolutionDetail(title: TitleItem) {
  if (title.key.startsWith('SYS_CLASS_')) {
    return title.unlocked
      ? 'This is your current class path. It changes flavor only.'
      : 'A locked class path signal is nearby.';
  }
  return title.unlocked
    ? getTitleEvolutionLine(title) ?? title.effect
    : 'Keep repeating the matching behavior to reveal this title.';
}

export function getSkillBranchFlavor(skill: SkillItem) {
  const coreBranches: Record<string, { name: string; note: string }> = {
    REROLL: { name: 'Quest Control', note: 'Turn pressure into a smaller next move.' },
    SHIELD: { name: 'Guard', note: 'Protect the run when a quest goes wrong.' },
    OVERDRIVE: { name: 'Burst', note: 'Push accepted work into bonus EXP.' },
    TIME_EXTEND: { name: 'Time', note: 'Create breathing room before reset.' },
    BREAKDOWN: { name: 'Focus', note: 'Split a quest into clear steps.' },
  };
  const core = coreBranches[skill.key];

  if (skill.origin === 'ai') {
    return {
      badge: 'SYSTEM BRANCH',
      name: core?.name ?? cleanBranchName(skill.name),
      note: 'The System shaped the flavor from your proof.',
    };
  }

  if (skill.origin === 'system') {
    return {
      badge: 'PROOF BRANCH',
      name: cleanBranchName(skill.name),
      note: skill.desc.replace(/^Passive\.\s*/i, ''),
    };
  }

  return {
    badge: skill.unlocked ? 'CORE BRANCH' : 'LOCKED BRANCH',
    name: core?.name ?? cleanBranchName(skill.name),
    note: core?.note ?? skill.desc,
  };
}

export function getSkillBranchPreview(skills: SkillItem[]) {
  return skills
    .slice()
    .sort((left, right) => Number(right.unlocked) - Number(left.unlocked))
    .slice(0, 3)
    .map((skill) => ({
      key: skill.key,
      ...getSkillBranchFlavor(skill),
    }));
}

function cleanBranchName(name: string) {
  return name
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}
