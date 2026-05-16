import { StyleSheet, View } from 'react-native';

const ACCENT = '#6BDBFF';

const cornerBase = {
  position: 'absolute' as const,
  width: 10,
  height: 10,
  borderColor: ACCENT,
};

export function PanelCorners() {
  return (
    <>
      <View style={styles.cornerTL} />
      <View style={styles.cornerTR} />
      <View style={styles.cornerBL} />
      <View style={styles.cornerBR} />
    </>
  );
}

const styles = StyleSheet.create({
  cornerTL: {
    ...cornerBase,
    top: -1,
    left: -1,
    borderTopWidth: 2,
    borderLeftWidth: 2,
  },
  cornerTR: {
    ...cornerBase,
    top: -1,
    right: -1,
    borderTopWidth: 2,
    borderRightWidth: 2,
  },
  cornerBL: {
    ...cornerBase,
    bottom: -1,
    left: -1,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
  },
  cornerBR: {
    ...cornerBase,
    bottom: -1,
    right: -1,
    borderBottomWidth: 2,
    borderRightWidth: 2,
  },
});

