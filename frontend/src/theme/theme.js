import { createTheme } from '@mui/material/styles';

// Bridge while pages move to the UI kit: a dark MUI theme with the kit's colors and
// fonts, so old MUI pages stay readable inside the new dark shell.
// Values are copied from src/ui-kit/theme.css. Remove this file together with MUI.
const kit = {
  void: '#050a16',
  glass: '#0a1a34',
  system: '#4fc3ff',
  systemDeep: '#1f7fd6',
  frost: '#dcefff',
  mist: '#8fa9cc',
  danger: '#ff4060',
  gold: '#ffd27a',
  aura: '#8a6cff',
  line: 'rgba(79, 195, 255, 0.16)',
  glow: '0 0 0 1px rgba(79, 195, 255, 0.35), 0 0 12px rgba(79, 195, 255, 0.15), 0 8px 24px rgba(0, 20, 60, 0.5)',
};

const displayFont = '"Chakra Petch", "Segoe UI", sans-serif';

const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: kit.system, dark: kit.systemDeep, contrastText: kit.void },
    secondary: { main: kit.aura, contrastText: kit.void },
    background: { default: kit.void, paper: kit.glass },
    text: { primary: kit.frost, secondary: kit.mist },
    divider: kit.line,
    success: { main: kit.gold, contrastText: kit.void },
    warning: { main: kit.gold, contrastText: kit.void },
    error: { main: kit.danger },
    info: { main: kit.system, contrastText: kit.void },
  },
  typography: {
    fontFamily: '"Saira", "Segoe UI", sans-serif',
    h1: { fontFamily: displayFont },
    h2: { fontFamily: displayFont },
    h3: { fontFamily: displayFont },
    h4: { fontFamily: displayFont, fontWeight: 700 },
    h5: { fontFamily: displayFont, fontWeight: 600 },
    h6: { fontFamily: displayFont, fontWeight: 600 },
    button: { fontFamily: displayFont },
  },
  shape: { borderRadius: 0 },
  components: {
    MuiButton: {
      styleOverrides: {
        root: { textTransform: 'none', fontWeight: 600 },
      },
    },
    MuiPaper: {
      styleOverrides: {
        // Dark mode adds a light overlay to raised surfaces; the kit uses flat glass.
        root: { backgroundImage: 'none' },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: { boxShadow: kit.glow },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 500 },
      },
    },
  },
});

export default theme;
