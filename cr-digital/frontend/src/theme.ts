import { createTheme } from '@mui/material/styles';

export const createCrTheme = (darkMode: boolean) =>
  createTheme({
    palette: {
      mode: darkMode ? 'dark' : 'light',
      primary: {
        main: darkMode ? '#90caf9' : '#0f4c81',
        contrastText: darkMode ? '#000000' : '#ffffff',
      },
      secondary: {
        main: darkMode ? '#ce93d8' : '#0284c7',
      },
      success: { main: darkMode ? '#22c55e' : '#15803d' },
      warning: { main: darkMode ? '#f59e0b' : '#b45309' },
      error: { main: darkMode ? '#ef4444' : '#b91c1c' },
      divider: darkMode ? '#262626' : '#e2e8f0',
      background: {
        default: darkMode ? '#000000' : '#f8fafc',
        paper: darkMode ? '#0a0a0a' : '#ffffff',
      },
    },
    shape: { borderRadius: 0 },
    typography: {
      fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
      button: { textTransform: 'none', fontWeight: 600 },
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: {
            minHeight: 42,
            borderRadius: 0,
            paddingInline: 16,
            boxShadow: 'none',
          },
          outlined: {
            borderColor: 'transparent',
            boxShadow: darkMode
              ? '0 2px 10px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(255, 255, 255, 0.06)'
              : '0 2px 8px rgba(15, 23, 42, 0.07)',
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: 0,
            border: 'none',
            boxShadow: darkMode
              ? '0 10px 28px rgba(0, 0, 0, 0.85), 0 2px 8px rgba(144, 202, 249, 0.06)'
              : '0 8px 24px rgba(15, 23, 42, 0.06), 0 2px 6px rgba(15, 23, 42, 0.04)',
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            borderRadius: 0,
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: 0,
          },
        },
      },
    },
  });
