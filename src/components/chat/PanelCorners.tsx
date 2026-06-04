import { StyleSheet, View } from 'react-native';

import { useSystemTheme } from '../app-shell/SystemThemeProvider';

const cornerBase = {
  position: 'absolute' as const,
  width: 10,
  height: 10,
};

export function PanelCorners() {
  const theme = useSystemTheme();
  const cornerStyle = {
    borderColor: theme.text,
    width: theme.cornerSize,
    height: theme.cornerSize,
  };

  return (
    <>
      <View style={[styles.cornerTL, cornerStyle, { borderTopWidth: theme.cornerWeight, borderLeftWidth: theme.cornerWeight }]} />
      <View style={[styles.cornerTR, cornerStyle, { borderTopWidth: theme.cornerWeight, borderRightWidth: theme.cornerWeight }]} />
      <View style={[styles.cornerBL, cornerStyle, { borderBottomWidth: theme.cornerWeight, borderLeftWidth: theme.cornerWeight }]} />
      <View style={[styles.cornerBR, cornerStyle, { borderBottomWidth: theme.cornerWeight, borderRightWidth: theme.cornerWeight }]} />
    </>
  );
}

const styles = StyleSheet.create({
  cornerTL: {
    ...cornerBase,
    top: -1,
    left: -1,
  },
  cornerTR: {
    ...cornerBase,
    top: -1,
    right: -1,
  },
  cornerBL: {
    ...cornerBase,
    bottom: -1,
    left: -1,
  },
  cornerBR: {
    ...cornerBase,
    bottom: -1,
    right: -1,
  },
});
