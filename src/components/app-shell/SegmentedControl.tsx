import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useSystemTheme } from './SystemThemeProvider';

export type SegmentOption<T extends string> = {
  key: T;
  label: string;
  meta?: string;
};

type Props<T extends string> = {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  wrap?: boolean;
};

export function SegmentedControl<T extends string>({ options, value, onChange, wrap = false }: Props<T>) {
  const theme = useSystemTheme();

  return (
    <View
      style={[
        styles.frame,
        wrap && styles.frameWrap,
        {
          backgroundColor: theme.surface,
          borderColor: theme.accentSoft,
          borderRadius: theme.frame === 'guide' ? 8 : theme.panelRadius,
        },
      ]}
    >
      {options.map((option) => {
        const selected = option.key === value;

        return (
          <Pressable
            key={option.key}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.key)}
            style={({ pressed }) => [
              styles.segment,
              wrap && styles.segmentWrapped,
              selected && {
                backgroundColor: theme.accentSoft,
                borderColor: theme.accentGlow,
                borderRadius: theme.frame === 'guide' ? 6 : 0,
              },
              pressed && styles.segmentPressed,
            ]}
          >
            <Text
              style={[styles.label, { color: selected ? theme.text : theme.textMuted }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.68}
            >
              {option.label}
            </Text>
            {option.meta ? (
              <Text style={[styles.meta, { color: selected ? theme.secondary : theme.textMuted }]} numberOfLines={1}>
                {option.meta}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: 'rgba(2, 6, 23, 0.48)',
    borderColor: 'rgba(107, 219, 255, 0.22)',
    borderWidth: 1,
    flexDirection: 'row',
    gap: 4,
    padding: 4,
  },
  frameWrap: {
    flexWrap: 'wrap',
  },
  segment: {
    alignItems: 'center',
    borderColor: 'transparent',
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 40,
    minWidth: 0,
    paddingHorizontal: 6,
    paddingVertical: 7,
  },
  segmentWrapped: {
    flexBasis: 104,
    minWidth: 104,
  },
  segmentSelected: {
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
    borderColor: 'rgba(107, 219, 255, 0.54)',
  },
  segmentPressed: {
    opacity: 0.72,
  },
  label: {
    color: 'rgba(186, 230, 253, 0.66)',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    letterSpacing: 0,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  labelSelected: {
    color: '#E0FCFF',
  },
  meta: {
    color: 'rgba(219, 243, 255, 0.44)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 8,
    marginTop: 2,
    textAlign: 'center',
  },
  metaSelected: {
    color: '#FDE68A',
  },
});
