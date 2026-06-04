import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { useSystemTheme } from '../../components/app-shell/SystemThemeProvider';
import { styles } from './styles';

function CornerBrackets() {
  const theme = useSystemTheme();

  return (
    <View pointerEvents="none" style={styles.cornerLayer}>
      <View style={[styles.cornerMark, styles.cornerTopLeft, { borderColor: theme.text }]} />
      <View style={[styles.cornerMark, styles.cornerTopRight, { borderColor: theme.text }]} />
      <View style={[styles.cornerMark, styles.cornerBottomLeft, { borderColor: theme.text }]} />
      <View style={[styles.cornerMark, styles.cornerBottomRight, { borderColor: theme.text }]} />
    </View>
  );
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  const theme = useSystemTheme();

  return (
    <View style={[styles.panel, { borderColor: theme.accentGlow, backgroundColor: theme.panel, shadowColor: theme.shadow }]}>
      <CornerBrackets />
      <Text style={[styles.bracketLabel, { color: theme.text }]}>{`[ ${title} ]`}</Text>
      <View style={styles.panelBody}>{children}</View>
    </View>
  );
}
