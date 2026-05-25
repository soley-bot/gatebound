import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { fonts, systemAssetColors } from './colors';

export type ProofTypeIconType = 'note' | 'timer' | 'photo' | 'screenshot';
export type ProofTypeIconStatus = 'required' | 'recommended' | 'optional' | 'satisfied' | 'failed';

type ProofTypeIconProps = {
  type: ProofTypeIconType;
  status?: ProofTypeIconStatus;
  size?: number;
  showLabel?: boolean;
  style?: StyleProp<ViewStyle>;
};

const typeMeta: Record<ProofTypeIconType, { code: string; label: string }> = {
  note: { code: 'N', label: 'Note' },
  timer: { code: 'T', label: 'Timer' },
  photo: { code: 'P', label: 'Photo' },
  screenshot: { code: 'S', label: 'Screen' },
};

const statusColors: Record<ProofTypeIconStatus, keyof typeof systemAssetColors> = {
  required: 'amber',
  recommended: 'cyan',
  optional: 'neutral',
  satisfied: 'green',
  failed: 'danger',
};

export function ProofTypeIcon({
  type,
  status = 'optional',
  size = 34,
  showLabel = false,
  style,
}: ProofTypeIconProps) {
  const colors = systemAssetColors[statusColors[status]];
  const iconSize = Math.max(size, 24);
  const meta = typeMeta[type];

  return (
    <View style={[styles.wrapper, style]}>
      <View
        style={[
          styles.icon,
          {
            width: iconSize,
            height: iconSize,
            borderColor: colors.glow,
            backgroundColor: colors.dim,
            shadowColor: colors.glow,
          },
        ]}
      >
        <View style={[styles.scan, { backgroundColor: colors.strong }]} />
        <Text
          style={[
            styles.code,
            {
              color: colors.text,
              fontSize: iconSize * 0.42,
            },
          ]}
        >
          {meta.code}
        </Text>
      </View>
      {showLabel ? <Text style={[styles.label, { color: colors.text }]}>{meta.label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    gap: 5,
  },
  icon: {
    alignItems: 'center',
    borderRadius: 7,
    borderWidth: 1,
    justifyContent: 'center',
    overflow: 'hidden',
    shadowOpacity: 0.24,
    shadowRadius: 8,
  },
  scan: {
    height: 1,
    left: 4,
    opacity: 0.72,
    position: 'absolute',
    right: 4,
    top: '32%',
  },
  code: {
    fontFamily: fonts.monoBold,
    letterSpacing: 0,
    textAlign: 'center',
  },
  label: {
    fontFamily: fonts.monoMedium,
    fontSize: 9,
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
});
