import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { styles } from './styles';

function CornerBrackets() {
  return (
    <View pointerEvents="none" style={styles.cornerLayer}>
      <View style={[styles.cornerMark, styles.cornerTopLeft]} />
      <View style={[styles.cornerMark, styles.cornerTopRight]} />
      <View style={[styles.cornerMark, styles.cornerBottomLeft]} />
      <View style={[styles.cornerMark, styles.cornerBottomRight]} />
    </View>
  );
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.panel}>
      <CornerBrackets />
      <Text style={styles.bracketLabel}>{`[ ${title} ]`}</Text>
      <View style={styles.panelBody}>{children}</View>
    </View>
  );
}
