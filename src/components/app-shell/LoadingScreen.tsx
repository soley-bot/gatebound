import { ActivityIndicator, Text, View } from 'react-native';

import { styles } from '../../appStyles';

export function LoadingScreen() {
  return (
    <View style={styles.centerScreen}>
      <ActivityIndicator color="#7DD3FC" />
      <Text style={styles.loadingText}>LOADING SYSTEM CACHE</Text>
    </View>
  );
}
