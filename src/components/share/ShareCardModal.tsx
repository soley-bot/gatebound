import { LinearGradient } from 'expo-linear-gradient';
import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { ShareCardData, getShareCardReason } from '../../shareCard';
import {
  Overlay,
  Panel,
  SystemButton,
} from '../app-shell/ShellPrimitives';
import { useSystemTheme } from '../app-shell/SystemThemeProvider';
import { ShareCardMomentMark } from '../moments';
import { PanelIn } from '../system';
import { SystemSigil } from '../system-assets';

const accentColors: Record<ShareCardData['accent'], { glow: string; strong: string; soft: string }> = {
  cyan: { glow: '#6BDBFF', strong: '#38BDF8', soft: 'rgba(107, 219, 255, 0.18)' },
  amber: { glow: '#FFD24D', strong: '#FACC15', soft: 'rgba(250, 204, 21, 0.18)' },
  green: { glow: '#5BFFA0', strong: '#22C55E', soft: 'rgba(34, 197, 94, 0.18)' },
  violet: { glow: '#C4B5FD', strong: '#A78BFA', soft: 'rgba(167, 139, 250, 0.2)' },
};

export function ShareCardModal({
  card,
  onClose,
}: {
  card: ShareCardData;
  onClose: () => void;
}) {
  const theme = useSystemTheme();
  const cardRef = useRef<View>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { width, height } = useWindowDimensions();
  const accent = accentColors[card.accent];
  const sigilVariant = card.kind === 'boss_clear' ? 'body' : card.kind === 'title_unlocked' ? 'class' : card.kind === 'proof_streak' ? 'social' : 'focus';
  const cardScale = Math.min(1, (width - 72) / 292, (height * 0.56) / 508);
  const previewSize = {
    width: 292 * cardScale,
    height: 508 * cardScale,
  };

  async function handleShare() {
    if (!cardRef.current || busy) return;
    setBusy(true);
    setMessage(null);

    try {
      const uri = await captureRef(cardRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
      });
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        setMessage('Sharing is not available on this device.');
      } else {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: 'Share Gatebound card',
          UTI: 'public.png',
        });
      }
    } catch {
      setMessage('Share card failed. Try again after reopening the app.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Overlay onClose={onClose} dimColor="rgba(0, 10, 25, 0.9)">
      <PanelIn style={styles.modal}>
        <ScrollView
          style={styles.modalScroller}
          contentContainerStyle={styles.modalScrollContent}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.previewFrame, previewSize]}>
            <View collapsable={false} ref={cardRef} style={[styles.captureSurface, { transform: [{ scale: cardScale }] }]}>
              <LinearGradient
                colors={theme.appGradient}
                style={[styles.card, { borderColor: theme.accentGlow, borderRadius: theme.panelRadius }]}
              >
                <View style={[styles.gateGlow, { borderColor: accent.strong, shadowColor: accent.glow }]} />
                <View style={[styles.gridPlane, { borderColor: accent.strong }]} />
                <View style={styles.cardHeader}>
                  <View style={[styles.sigil, { borderColor: theme.accentGlow, backgroundColor: theme.accentSoft, borderRadius: theme.panelRadius }]}>
                    <SystemSigil variant={sigilVariant} size={32} />
                  </View>
                  <View>
                    <Text style={[styles.brand, { color: theme.text, textShadowColor: theme.accentGlow }]}>GATEBOUND</Text>
                    <Text style={[styles.cardLabel, { color: accent.glow }]}>{card.label}</Text>
                  </View>
                </View>

                <View style={styles.heroBlock}>
                  <View style={styles.heroMark}>
                    <ShareCardMomentMark kind={card.kind} titleLine={card.titleLine} size={86} />
                  </View>
                  <Text
                    style={[styles.headline, { textShadowColor: accent.glow }]}
                    numberOfLines={4}
                    adjustsFontSizeToFit
                    minimumFontScale={0.58}
                  >
                    {card.headline}
                  </Text>
                  <Text style={[styles.rankLine, { color: theme.secondary }]}>{card.rankLine}</Text>
                </View>

                <View style={[styles.dataPanel, { borderColor: theme.accentSoft, backgroundColor: theme.surface }]}>
                  <ShareMetric label="TITLE" value={card.titleLine} />
                  <ShareMetric label="SIGNAL" value={card.statLine} />
                  <ShareMetric label="CHAIN" value={card.streakLine} />
                </View>

                <View style={styles.cardFooter}>
                  <Text style={[styles.footerText, { color: theme.textMuted }]}>{card.footer}</Text>
                  <Text style={styles.privateText}>{card.privacyLine.toUpperCase()}</Text>
                </View>
              </LinearGradient>
            </View>
          </View>

          <Panel>
            <Text style={[styles.privacyLabel, { color: theme.text }]}>SHARE PREVIEW</Text>
            <Text style={styles.privacyText}>{getShareCardReason(card.kind)}</Text>
            {message ? <Text style={styles.errorText}>{message}</Text> : null}
          </Panel>
        </ScrollView>

        <View style={styles.actions}>
          <Pressable
            onPress={onClose}
            style={({ pressed }) => [
              styles.closeButton,
              {
                borderColor: theme.accentSoft,
                backgroundColor: theme.surface,
                borderRadius: theme.panelRadius,
              },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.closeButtonText, { color: theme.text }]}>Close</Text>
          </Pressable>
          <View style={styles.shareButtonWrap}>
            <SystemButton label={busy ? 'Preparing...' : 'Share card'} onPress={handleShare} disabled={busy} flush />
          </View>
        </View>
      </PanelIn>
    </Overlay>
  );
}

function ShareMetric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metricRow}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>{value}</Text>
    </View>
  );
}

const fonts = {
  displayBold: 'ChakraPetch_700Bold',
  monoRegular: 'JetBrainsMono_400Regular',
  monoBold: 'JetBrainsMono_700Bold',
};

const styles = StyleSheet.create({
  modal: {
    width: '100%',
    maxWidth: 390,
    maxHeight: '94%',
    minHeight: 0,
    alignItems: 'stretch',
    gap: 12,
  },
  modalScroller: {
    flexShrink: 1,
    minHeight: 0,
  },
  modalScrollContent: {
    alignItems: 'stretch',
    gap: 12,
    paddingBottom: 2,
  },
  previewFrame: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  captureSurface: {
    width: 292,
    height: 508,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: 292,
    height: 508,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.55)',
    padding: 20,
    justifyContent: 'space-between',
  },
  gateGlow: {
    position: 'absolute',
    width: 218,
    height: 218,
    borderWidth: 2,
    top: 96,
    left: 36,
    opacity: 0.38,
    transform: [{ rotate: '45deg' }],
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 28,
  },
  gridPlane: {
    position: 'absolute',
    left: 22,
    right: 22,
    bottom: 92,
    height: 110,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    opacity: 0.24,
    transform: [{ perspective: 300 }, { rotateX: '58deg' }],
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sigil: {
    width: 48,
    height: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    color: '#F8FAFC',
    fontFamily: fonts.displayBold,
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: 2,
    textShadowColor: 'rgba(107, 219, 255, 0.65)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  cardLabel: {
    marginTop: 3,
    fontFamily: fonts.monoBold,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.4,
  },
  heroBlock: {
    minHeight: 214,
    justifyContent: 'center',
  },
  heroMark: {
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  headline: {
    color: '#E0F2FE',
    fontFamily: fonts.displayBold,
    fontSize: 32,
    lineHeight: 35,
    fontWeight: '900',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 18,
  },
  rankLine: {
    marginTop: 12,
    color: '#FFD24D',
    fontFamily: fonts.monoBold,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  dataPanel: {
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.28)',
    backgroundColor: 'rgba(2, 6, 23, 0.56)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 4,
  },
  metricRow: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(107, 219, 255, 0.12)',
    paddingVertical: 7,
  },
  metricLabel: {
    color: 'rgba(186, 230, 253, 0.54)',
    fontFamily: fonts.monoBold,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  metricValue: {
    marginTop: 3,
    color: '#DBF3FF',
    fontFamily: fonts.displayBold,
    fontSize: 17,
    fontWeight: '900',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  footerText: {
    color: 'rgba(219, 243, 255, 0.58)',
    fontFamily: fonts.monoRegular,
    fontSize: 9,
  },
  privateText: {
    color: '#5BFFA0',
    fontFamily: fonts.monoBold,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  privacyLabel: {
    color: '#BAE6FD',
    fontFamily: fonts.monoBold,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  privacyText: {
    marginTop: 5,
    color: 'rgba(219, 243, 255, 0.72)',
    fontFamily: fonts.monoRegular,
    fontSize: 11,
    lineHeight: 16,
  },
  errorText: {
    marginTop: 8,
    color: '#FF5C72',
    fontFamily: fonts.monoBold,
    fontSize: 10,
  },
  actions: {
    flexShrink: 0,
    flexDirection: 'row',
    gap: 10,
  },
  closeButton: {
    width: 96,
    minHeight: 48,
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(14, 165, 233, 0.1)',
  },
  closeButtonText: {
    color: '#C8F2FF',
    fontFamily: fonts.displayBold,
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  shareButtonWrap: {
    flex: 1,
  },
  pressed: {
    opacity: 0.72,
  },
});
