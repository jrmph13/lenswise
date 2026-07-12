import { extendTheme, type ThemeConfig } from "@chakra-ui/react";

// Instrument-panel look: warm neutral paper / graphite, one signal colour
// (focus-scale amber), hairline borders, mono readouts. No gradients.

const config: ThemeConfig = {
  initialColorMode: "system",
  useSystemColorMode: false,
};

const theme = extendTheme({
  config,
  // xs covers ~320px phones; anything below that is "base" (flip / feature phones, watches)
  breakpoints: {
    base: "0em",
    xs: "20em",
    sm: "30em",
    md: "48em",
    lg: "62em",
    xl: "80em",
    "2xl": "96em",
  },
  fonts: {
    heading: "'Bricolage Grotesque', 'Geist', system-ui, -apple-system, 'Segoe UI', sans-serif",
    body: "'Geist', system-ui, -apple-system, 'Segoe UI', sans-serif",
    mono: "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  },
  colors: {
    // signal colour, used sparingly (active values, focus point)
    brand: {
      50: "#fdf6e7",
      100: "#f9e6bd",
      200: "#f3d18b",
      300: "#ebb955",
      400: "#e2a52f",
      500: "#c98a16",
      600: "#a46e10",
      700: "#7d530d",
      800: "#573a0a",
      900: "#352306",
    },
    ink: {
      50: "#f4f3ef",
      100: "#eae8e2",
      200: "#d9d6cd",
      300: "#bdb9ae",
      400: "#8e8a80",
      500: "#6b675e",
      600: "#4d4a43",
      700: "#302e2a",
      750: "#252421",
      800: "#1c1b19",
      900: "#141412",
      950: "#0e0e0d",
    },
  },
  radii: {
    card: "6px",
  },
  shadows: {
    card: "none",
    cardHover: "none",
    outline: "0 0 0 2px rgba(226,165,47,0.6)",
  },
  styles: {
    global: (props: { colorMode: string }) => ({
      body: {
        bg: props.colorMode === "dark" ? "ink.950" : "ink.50",
        color: props.colorMode === "dark" ? "ink.100" : "ink.800",
        "--bd-line": props.colorMode === "dark" ? "rgba(255,255,255,0.045)" : "rgba(20,20,18,0.055)",
        "--bd-dot": props.colorMode === "dark" ? "rgba(255,255,255,0.09)" : "rgba(20,20,18,0.12)",
      },
      "::selection": { bg: "brand.200", color: "ink.900" },
    }),
  },
  components: {
    Button: {
      baseStyle: { fontWeight: 500, borderRadius: "4px" },
      sizes: { sm: { fontSize: "13px" } },
    },
    Badge: {
      baseStyle: {
        borderRadius: "3px",
        fontWeight: 500,
        fontFamily: "mono",
        textTransform: "none",
        letterSpacing: 0,
      },
    },
    Select: {
      baseStyle: { field: { borderRadius: "4px" } },
      defaultProps: { focusBorderColor: "brand.400" },
    },
    Input: {
      baseStyle: { field: { fontFamily: "mono" } },
      defaultProps: { focusBorderColor: "brand.400" },
    },
    Slider: {
      baseStyle: {
        track: { borderRadius: "1px", h: "3px" },
        thumb: {
          w: "12px",
          h: "18px",
          borderRadius: "2px",
          boxShadow: "0 0 0 1px rgba(0,0,0,0.35)",
          _focusVisible: { boxShadow: "0 0 0 3px rgba(226,165,47,0.55)" },
        },
      },
    },
    Tooltip: {
      baseStyle: { borderRadius: "4px", px: 2.5, py: 1.5, fontSize: "xs", fontWeight: 400 },
    },
  },
});

export default theme;
