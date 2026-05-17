import type { GameState } from '../../system';

type TitleItem = GameState['titles'][number];
type SkillItem = GameState['skills'][number];

export function getClassEvolutionSignal(game: GameState) {
  const classTitle = game.titles.find((title) => title.key.startsWith('SYS_CLASS_') && title.unlocked);
  const className = classTitle?.name ?? game.systemProtocol.playerClass;
  const arc = game.systemProtocol.currentArc || `${game.profile?.focus ?? 'Daily'} Path`;
  const proofLeft = Math.max(0, 3 - game.proofStreak);
  const levelLeft = Math.max(0, 3 - game.level);

  if (classTitle?.origin === 'ai') {
    return {
      badge: 'SYSTEM EVOLVED',
      name: className,
      arc,
      summary: classTitle.effect || 'The System shaped this class from your proof.',
      next: game.systemProtocol.skillTreeFocus.find((item) => !item.toLowerCase().startsWith('class path:'))
        ?? 'Keep clearing quests to sharpen the next branch.',
    };
  }

  if (classTitle) {
    return {
      badge: 'PATH OPEN',
      name: className,
      arc,
      summary: classTitle.effect || 'A class path formed from repeated proof.',
      next: 'Repeat the same proof pattern to evolve the path.',
    };
  }

  const needs = [
    levelLeft > 0 ? `Lv.${game.level + levelLeft}` : null,
    proofLeft > 0 ? `${proofLeft} proof streak left` : null,
  ].filter(Boolean).join(' + ');

  return {
    badge: 'FORMING',
    name: className,
    arc,
    summary: 'Your first class path is forming from levels and proof.',
    next: needs || 'Finish one more quest set to check the class path.',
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
