import { Pressable, ScrollView, Text, View } from 'react-native';
import { useState } from 'react';

import { styles } from '../../appStyles';
import { Panel, SystemButton, Overlay } from '../app-shell/ShellPrimitives';
import { FlickerText, PanelIn, SystemIcon, getSkillIconName } from '../system';
import type { AllocationInput, GameState, SkillKey, StatKey } from '../../system';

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
  const [skillKey, setSkillKey] = useState<SkillKey | undefined>(undefined);
  const spentStats = Object.values(statPlan).reduce((sum, value) => sum + (value ?? 0), 0);
  const canConfirm = spentStats === requiredStatPoints && (requiredSkillPoints === 0 || Boolean(skillKey));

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
              <Text style={styles.verifyHeading}>CHOOSE ONE SKILL</Text>
              {game.skills.map((skill) => (
                <Pressable
                  key={skill.key}
                  onPress={() => setSkillKey(skill.key)}
                  style={[styles.skillSelectRow, skillKey === skill.key && styles.skillSelectRowActive]}
                >
                  <View style={styles.activeSkillIcon}>
                    <SystemIcon name={getSkillIconName(skill)} size={20} color="#C8F2FF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.skillName}>{skill.name} / LV.{skill.level}</Text>
                    <Text style={styles.skillDesc}>{skill.unlocked ? 'UPGRADE SKILL' : skill.unlockRequirement}</Text>
                  </View>
                </Pressable>
              ))}
            </Panel>
          ) : null}
        </ScrollView>

        <View style={styles.levelModalFooter}>
          <View style={styles.levelModalFooterStatus}>
            <Text style={styles.unallocatedLabel}>POINTS USED</Text>
            <Text style={styles.unallocatedValue}>
              {spentStats}/{requiredStatPoints} STAT{requiredSkillPoints > 0 ? ` / ${skillKey ? '1' : '0'}/${requiredSkillPoints} SKILL` : ''}
            </Text>
          </View>
          <SystemButton
            label={canConfirm ? 'Confirm level up' : 'Use required points'}
            onPress={() => onAllocate({ stats: statPlan, skillKey })}
            disabled={!canConfirm}
            flush
          />
        </View>
      </PanelIn>
    </Overlay>
  );
}
