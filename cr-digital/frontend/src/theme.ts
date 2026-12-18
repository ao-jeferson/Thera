import { createTheme } from '@mui/material/styles';

export const createCrTheme = (highContrast: boolean) =>
  createTheme({
    palette: {
      mode: highContrast ? 'dark' : 'light',
      primary: {
        main: highContrast ? '#facc15' : '#0f4c81',
        contrastText: highContrast ? '#000000' : '#ffffff',
      },
      secondary: {
        main: highContrast ? '#38bdf8' : '#0284c7',
      },
      success: { main: '#15803d' },
      warning: { main: '#b45309' },
      error: { main: '#b91c1c' },
      background: {
        default: highContrast ? '#000000' : '#f1f5f9',
        paper: highContrast ? '#111111' : '#ffffff',
      },
    },
    shape: { borderRadius: 10 },
    typography: {
      fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
      button: { textTransform: 'none', fontWeight: 600 },
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: {
            minHeight: 42,
            borderRadius: 8,
            paddingInline: 16,
          },
        },
      },
    },
  });
