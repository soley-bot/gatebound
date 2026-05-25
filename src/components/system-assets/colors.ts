export const systemAssetColors = {
  cyan: {
    glow: '#6BDBFF',
    strong: '#38BDF8',
    soft: 'rgba(107, 219, 255, 0.18)',
    dim: 'rgba(107, 219, 255, 0.08)',
    text: '#DBF3FF',
  },
  pink: {
    glow: '#FF7A93',
    strong: '#FF3A5C',
    soft: 'rgba(255, 92, 114, 0.18)',
    dim: 'rgba(255, 92, 114, 0.08)',
    text: '#FFD6DC',
  },
  green: {
    glow: '#5BFFA0',
    strong: '#22C55E',
    soft: 'rgba(34, 197, 94, 0.18)',
    dim: 'rgba(34, 197, 94, 0.08)',
    text: '#D8FFE8',
  },
  violet: {
    glow: '#C4B5FD',
    strong: '#A78BFA',
    soft: 'rgba(167, 139, 250, 0.2)',
    dim: 'rgba(167, 139, 250, 0.08)',
    text: '#EEE9FF',
  },
  amber: {
    glow: '#FFD24D',
    strong: '#FBBF24',
    soft: 'rgba(251, 191, 36, 0.18)',
    dim: 'rgba(251, 191, 36, 0.08)',
    text: '#FDE68A',
  },
  neutral: {
    glow: '#BAE6FD',
    strong: '#64748B',
    soft: 'rgba(148, 163, 184, 0.16)',
    dim: 'rgba(148, 163, 184, 0.08)',
    text: '#E0F2FE',
  },
  danger: {
    glow: '#FF5C72',
    strong: '#DC2626',
    soft: 'rgba(220, 38, 38, 0.2)',
    dim: 'rgba(220, 38, 38, 0.08)',
    text: '#FECACA',
  },
};

export type SystemAssetColor = keyof typeof systemAssetColors;

export const fonts = {
  displayBold: 'ChakraPetch_700Bold',
  monoRegular: 'JetBrainsMono_400Regular',
  monoMedium: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
};
