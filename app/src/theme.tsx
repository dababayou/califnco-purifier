import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const light = {
  bg: '#F3F7FB',
  card: '#FFFFFF',
  text: '#0B1B2B',
  sub: '#5B6B7C',
  primary: '#0A7CFF',
  border: '#E1E8F0',
  danger: '#DC2626',
  success: '#15803D',
  warn: '#B45309',
  chip: '#E6F0FF',
  input: '#FFFFFF',
  imageBg: '#FFFFFF',
};

const dark: typeof light = {
  bg: '#0A121C',
  card: '#121D2B',
  text: '#EAF1F8',
  sub: '#8EA0B3',
  primary: '#4DA3FF',
  border: '#22324A',
  danger: '#F87171',
  success: '#4ADE80',
  warn: '#FBBF24',
  chip: '#17304F',
  input: '#0E1826',
  imageBg: '#FFFFFF',
};

export type Palette = typeof light;
export type ThemeMode = 'system' | 'light' | 'dark';

interface ThemeValue {
  colors: Palette;
  isDark: boolean;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeValue>({ colors: light, isDark: false, mode: 'system', setMode: () => {} });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    AsyncStorage.getItem('themeMode')
      .then((saved) => {
        if (saved === 'light' || saved === 'dark' || saved === 'system') setModeState(saved);
      })
      .catch(() => {});
  }, []);

  const value = useMemo<ThemeValue>(() => {
    const isDark = mode === 'system' ? system === 'dark' : mode === 'dark';
    return {
      colors: isDark ? dark : light,
      isDark,
      mode,
      setMode: (next) => {
        setModeState(next);
        AsyncStorage.setItem('themeMode', next).catch(() => {});
      },
    };
  }, [mode, system]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
