import type { BorderStyle, UINode } from '../types/schema';

export interface UIThemePreset {
  id: string;
  name: string;
  description: string;
  windowBg: string;
  buttonBg: string;
  borderColor: string;
  borderStyle: BorderStyle;
  borderRadius: number;
  opacity: number;
  textColor: string;
  accentTextColor: string;
  hoverColor: string;
  selectedColor: string;
}

export const UI_THEME_PRESETS: UIThemePreset[] = [
  {
    id: 'mz_classic_blue',
    name: '經典深藍 (MZ 原生風)',
    description: 'RPG Maker MZ 經典深海藍底與銀白邊框，高可讀性。',
    windowBg: '#1a2035',
    buttonBg: '#232c47',
    borderColor: '#9bb0e0',
    borderStyle: 'windowskin',
    borderRadius: 6,
    opacity: 0.9,
    textColor: '\\C[0]',
    accentTextColor: '\\C[14]',
    hoverColor: '#3b4a7a',
    selectedColor: '#4f46e5',
  },
  {
    id: 'dark_gold_fantasy',
    name: '暗金奇幻 (JRPG 華麗風)',
    description: '深黑曜石底色搭配暖金色細框，適合奇幻冒險與騎士物語。',
    windowBg: '#141219',
    buttonBg: '#221d2b',
    borderColor: '#d4af37',
    borderStyle: 'rounded-solid',
    borderRadius: 8,
    opacity: 0.94,
    textColor: '#f5efe0',
    accentTextColor: '\\C[14]',
    hoverColor: '#3d304d',
    selectedColor: '#b8860b',
  },
  {
    id: 'cyber_neon',
    name: '賽博霓虹 (科幻 HUD 風)',
    description: '銳利直角、深青黑底色配青藍光邊，適合科幻／現代都市 RPG。',
    windowBg: '#09131d',
    buttonBg: '#0f2233',
    borderColor: '#22d3ee',
    borderStyle: 'rounded-solid',
    borderRadius: 2,
    opacity: 0.92,
    textColor: '#e0faff',
    accentTextColor: '\\C[1]',
    hoverColor: '#164e63',
    selectedColor: '#0891b2',
  },
  {
    id: 'parchment_scroll',
    name: '羊皮紙古卷 (手繪童話風)',
    description: '溫暖米白羊皮紙配深棕墨水字體，適合治癒系或中世紀冒險。',
    windowBg: '#efe4cc',
    buttonBg: '#e2d0ad',
    borderColor: '#7c5532',
    borderStyle: 'rounded-solid',
    borderRadius: 10,
    opacity: 0.96,
    textColor: '#2b1d12',
    accentTextColor: '#8b2e16',
    hoverColor: '#d4bc8e',
    selectedColor: '#a66d3b',
  },
  {
    id: 'minimal_slate',
    name: '極簡暗夜 (現代扁平風)',
    description: '低飽和炭灰與柔和圓角，突顯角色立繪與地圖畫面。',
    windowBg: '#18181b',
    buttonBg: '#27272a',
    borderColor: '#52525b',
    borderStyle: 'rounded-solid',
    borderRadius: 10,
    opacity: 0.88,
    textColor: '#f4f4f5',
    accentTextColor: '#a5b4fc',
    hoverColor: '#3f3f46',
    selectedColor: '#6366f1',
  },
];

export function applyThemeToNode(node: UINode, theme: UIThemePreset): UINode {
  const isTransparent =
    node.type === 'text' ||
    node.type === 'container' ||
    node.type === 'image' ||
    node.type === 'icon' ||
    node.type === 'face';
  const isButton = node.type === 'button';

  return {
    ...node,
    style: {
      ...node.style,
      backgroundColor: isTransparent ? 'transparent' : isButton ? theme.buttonBg : theme.windowBg,
      opacity: isTransparent ? 1 : theme.opacity,
      borderStyle: isTransparent ? 'none' : isButton ? 'rounded-solid' : theme.borderStyle,
      borderColor: theme.borderColor,
      borderRadius: theme.borderRadius,
      textColor: node.style.textColor === '\\C[14]' || node.style.textColor === '\\C[6]' ? theme.accentTextColor : theme.textColor,
      hoverColor: theme.hoverColor,
      selectedColor: theme.selectedColor,
    },
  };
}
