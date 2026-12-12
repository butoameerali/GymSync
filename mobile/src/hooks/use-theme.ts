import { Colors } from '@/constants/theme';
import { useThemeMode } from '@/context/ThemeContext';

export function useTheme() {
  const { scheme } = useThemeMode();
  return Colors[scheme];
}
