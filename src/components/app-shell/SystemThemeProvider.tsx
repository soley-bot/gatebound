import { createContext, useContext, type ReactNode } from 'react';

import { getSystemTheme, type SystemTheme } from '../../systemTheme';

const SystemThemeContext = createContext<SystemTheme>(getSystemTheme('TACTICIAN'));

export function SystemThemeProvider({
  children,
  theme,
}: {
  children: ReactNode;
  theme: SystemTheme;
}) {
  return (
    <SystemThemeContext.Provider value={theme}>
      {children}
    </SystemThemeContext.Provider>
  );
}

export function useSystemTheme() {
  return useContext(SystemThemeContext);
}
