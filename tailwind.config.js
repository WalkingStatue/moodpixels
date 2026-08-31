/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Semantic tokens (see global/global.css + lib/theme.ts)
        background: "rgb(var(--background) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        surfaceAlt: "rgb(var(--surface-alt) / <alpha-value>)",
        border: "rgb(var(--border) / <alpha-value>)",
        text: "rgb(var(--text) / <alpha-value>)",
        textMuted: "rgb(var(--text-muted) / <alpha-value>)",
        textFaint: "rgb(var(--text-faint) / <alpha-value>)",
        accent: "rgb(var(--accent) / <alpha-value>)",
        accentContrast: "rgb(var(--accent-contrast) / <alpha-value>)",
        danger: "rgb(var(--danger) / <alpha-value>)",
        success: "rgb(var(--success) / <alpha-value>)",
        overlay: "rgb(var(--overlay) / <alpha-value>)",
        gridEmpty: "rgb(var(--grid-empty) / <alpha-value>)",
        // legacy — kept during migration
        cream: "#F9F6F0",
        navy: "#1A202C",
      },
      borderRadius: {
        sm: "6px",
        md: "10px",
        lg: "14px",
        xl: "20px",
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
