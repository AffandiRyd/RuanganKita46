import { ThemeType } from '../types';

export interface ThemeStyles {
  primary: string;
  primaryHover: string;
  primaryBgLight: string;
  primaryBorder: string;
  badgeBg: string;
  badgeText: string;
  headerGradient: string;
  accentDot: string;
  cardBorderHover: string;
}

export const THEMES: Record<ThemeType, { name: string; icon: string; styles: ThemeStyles }> = {
  navy: {
    name: 'SMKN 46 Sapphire',
    icon: '🎓',
    styles: {
      primary: 'bg-blue-700 text-white',
      primaryHover: 'hover:bg-blue-800',
      primaryBgLight: 'bg-blue-50 text-blue-800 border-blue-200',
      primaryBorder: 'border-blue-700',
      badgeBg: 'bg-blue-100',
      badgeText: 'text-blue-800',
      headerGradient: 'from-slate-900 via-blue-950 to-slate-900 text-white',
      accentDot: 'bg-blue-500',
      cardBorderHover: 'hover:border-blue-400',
    },
  },
  emerald: {
    name: 'Modern Emerald',
    icon: '🌿',
    styles: {
      primary: 'bg-emerald-700 text-white',
      primaryHover: 'hover:bg-emerald-800',
      primaryBgLight: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      primaryBorder: 'border-emerald-700',
      badgeBg: 'bg-emerald-100',
      badgeText: 'text-emerald-800',
      headerGradient: 'from-zinc-900 via-emerald-950 to-zinc-900 text-white',
      accentDot: 'bg-emerald-500',
      cardBorderHover: 'hover:border-emerald-400',
    },
  },
  slate: {
    name: 'Clean Executive Slate',
    icon: '⚡',
    styles: {
      primary: 'bg-slate-900 text-white',
      primaryHover: 'hover:bg-black',
      primaryBgLight: 'bg-slate-100 text-slate-900 border-slate-300',
      primaryBorder: 'border-slate-900',
      badgeBg: 'bg-slate-200',
      badgeText: 'text-slate-900',
      headerGradient: 'from-black via-slate-900 to-black text-white',
      accentDot: 'bg-slate-400',
      cardBorderHover: 'hover:border-slate-600',
    },
  },
};
