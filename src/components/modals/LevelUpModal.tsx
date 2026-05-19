import { Pressable, ScrollView, Text, View } from 'react-native';
import { useState } from 'react';

import { styles } from '../../appStyles';
import { Panel, SystemButton, Overlay } from '../app-shell/ShellPrimitives';
import { FlickerText, PanelIn, SystemIcon, getSkillIconName } from '../system';
import { canAllocateSkillPoint, type AllocationInput, type GameState, type SkillKey, type StatKey } from '../../system';

export function LevelUpModal({
  game,
  onAllocate,
}: {
  game: GameState;
  onAllocate: (allocation: AllocationInput) => void;
}) {
  const pending = game.pendingAllocation;
  const requiredStatPoints = pending?.statPoints ?? game.unallocatedStatPoints;
  const requiredSkillPoints = pending?.skillPoints ?? 0;
  const [statPlan, setStatPlan] = useState<Partial<Record<StatKey, number>>>({});
  const [skillKeys, setSkillKeys] = useState<SkillKey[]>([]);
  const skillOptions = game.skills.filter(canAllocateSkillPoint);
  const selectedSkillKeys = skillKeys.filter((skillKey) => skillOptions.some((skill) => skill.key === skillKey));
  const spentStats = Object.values(statPlan).reduce((sum, value) => sum + (value ?? 0), 0);
  const canConfirm = spentStats === requiredStatPoints && selectedSkillKeys.length === requiredSkillPoints;

  function adjustPlan(statKey: StatKey, delta: number) {
    setStatPlan((current) => {
      const nextValue = Math.max(0, (current[statKey] ?? 0) + delta);
      const next = { ...current, [statKey]: nextValue };
      const nextTotal = Object.values(next).reduce((sum, value) => sum + (value ?? 0), 0);

      if (nextTotal > requiredStatPoints) {
        return current;
      }

      return next;
    });
  }

  function toggleSkill(skillKey: SkillKey) {
    setSkillKeys((current) => {
      if (current.includes(skillKey)) {
        return current.filter((key) => key !== skillKey);
      }

      if (current.length >= requiredSkillPoints) {
        return current;
      }

      return [...current, skillKey];
    });
  }

  return (
    <Overlay onClose={() => undefined} dimColor="rgba(0, 10, 25, 0.9)">
      <PanelIn style={styles.levelModal}>
        <View style={styles.levelModalHeader}>
          <FlickerText style={styles.notificationRule}>NOTIFICATION</FlickerText>
          <Text style={styles.levelUpTitle}>LEVEL UP</Text>
          <Text style={styles.levelUpSubtitle}>YOU HAVE REACHED LV. {String(game.level).padStart(2, '0')}</Text>
        </View>

        <ScrollView
          style={styles.levelModalScroll}
          contentContainerStyle={styles.levelModalScrollContent}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
        >
          <Panel>
            <Text style={styles.verifyHeading}>CHOOSE STAT POINTS</Text>
            {game.stats.map((stat) => (
              <View key={stat.key} style={styles.allocationControlRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.statRowLabel}>{stat.key} / {stat.label}</Text>
                  <Text style={styles.skillDesc}>CURRENT {stat.value} / ADD {statPlan[stat.key] ?? 0}</Text>
                </View>
                <Pressable style={styles.pointButton} onPress={() => adjustPlan(stat.key, -1)}>
                  <Text style={styles.pointButtonText}>-</Text>
                </Pressable>
                <Text style={styles.allocationValue}>{statPlan[stat.key] ?? 0}</Text>
                <Pressable style={styles.pointButton} onPress={() => adjustPlan(stat.key, 1)}>
                  <Text style={styles.pointButtonText}>+</Text>
                </Pressable>
              </View>
            ))}
            <View style={styles.unallocatedRow}>
              <Text style={styles.unallocatedLabel}>STAT POINTS NEEDED</Text>
              <Text style={styles.unallocatedValue}>{spentStats}/{requiredStatPoints}</Text>
            </View>
          </Panel>

          {requiredSkillPoints > 0 ? (
            <Panel>
              <Text style={styles.verifyHeading}>CHOOSE SKILL UPGRADES</Text>
              {skillOptions.length === 0 ? (
                <Text style={styles.skillDesc}>No eligible skill upgrades remain.</Text>
              ) : null}
              {skillOptions.map((skill) => {
                const isSelected = skillKeys.includes(skill.key);

                return (
                  <Pressable
                    key={skill.key}
                    onPress={() => toggleSkill(skill.key)}
                    style={[styles.skillSelectRow, isSelected && styles.skillSelectRowActive]}
                  >
                    <View style={styles.activeSkillIcon}>
                      <SystemIcon name={getSkillIconName(skill)} size={20} color="#C8F2FF" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.skillName}>{skill.name} / LV.{skill.level}</Text>
                      <Text style={styles.skillDesc}>{skill.unlocked ? 'UPGRADE SKILL' : skill.unlockRequirement}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </Panel>
          ) : null}
        </ScrollView>

        <View style={styles.levelModalFooter}>
          <View style={styles.levelModalFooterStatus}>
            <Text style={styles.unallocatedLabel}>POINTS USED</Text>
            <Text style={styles.unallocatedValue}>
              {spentStats}/{requiredStatPoints} STAT{requiredSkillPoints > 0 ? ` / ${selectedSkillKeys.length}/${requiredSkillPoints} SKILL` : ''}
            </Text>
          </View>
          <SystemButton
            label={canConfirm ? 'Confirm level up' : 'Use required points'}
            onPress={() => onAllocate({ stats: statPlan, skillKeys: selectedSkillKeys })}
            disabled={!canConfirm}
            flush
          />
        </View>
      </PanelIn>
    </Overlay>
  );
}
