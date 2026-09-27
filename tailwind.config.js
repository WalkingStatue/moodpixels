/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  // `class`, not `media`: NativeWind's own colour-scheme state drives the
  // `dark:` variant, which is what lets Settings pin light or dark instead of
  // being at the mercy of `prefers-color-scheme`. See lib/appearance.ts.
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Semantic tokens (see global/global.css + lib/theme.ts)
        background: "rgb(var(--background) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        surfaceSunken: "rgb(var(--surface-sunken) / <alpha-value>)",
        surfaceAlt: "rgb(var(--surface-alt) / <alpha-value>)",
        border: "rgb(var(--border) / <alpha-value>)",
        borderStrong: "rgb(var(--border-strong) / <alpha-value>)",
        text: "rgb(var(--text) / <alpha-value>)",
        textMuted: "rgb(var(--text-muted) / <alpha-value>)",
        textFaint: "rgb(var(--text-faint) / <alpha-value>)",
        accent: "rgb(var(--accent) / <alpha-value>)",
        accentSoft: "rgb(var(--accent-soft) / <alpha-value>)",
        accentContrast: "rgb(var(--accent-contrast) / <alpha-value>)",
        danger: "rgb(var(--danger) / <alpha-value>)",
        dangerSoft: "rgb(var(--danger-soft) / <alpha-value>)",
        success: "rgb(var(--success) / <alpha-value>)",
        badgeBg: "rgb(var(--badge-bg) / <alpha-value>)",
        badgeText: "rgb(var(--badge-text) / <alpha-value>)",
        chartGrid: "rgb(var(--chart-grid) / <alpha-value>)",
        gridEmpty: "rgb(var(--grid-empty) / <alpha-value>)",
        shadow: "rgb(var(--shadow) / <alpha-value>)",
      },
      borderRadius: {
        sm: "6px",
        md: "10px",
        lg: "14px",
        xl: "20px",
        card: "24px",
        "2xl": "28px",
        full: "9999px",
      },
      fontFamily: {
        sans: ["Inter_400Regular"],
        medium: ["Inter_500Medium"],
        semibold: ["Inter_600SemiBold"],
        bold: ["Inter_700Bold"],
      },
      fontSize: {
        caption: ["12px", "16px"],
        footnote: ["13px", "18px"],
        body: ["15px", "22px"],
        callout: ["17px", "24px"],
        title3: ["20px", "26px"],
        title2: ["24px", "30px"],
        title1: ["30px", "36px"],
        display: ["40px", "44px"],
      },
      spacing: {
        gutter: "16px",
        section: "24px",
        screen: "20px",
      },
    },
  },
  plugins: [],
}
