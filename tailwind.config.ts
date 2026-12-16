import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        primary: "#2563EB",
        "primary-dark": "#1D4ED8",
        "primary-light": "#3B82F6",
        // Semantic tokens flip between light and dark in app/globals.css.
        navy: "rgb(var(--navy) / <alpha-value>)",
        secondary: "#38BDF8",
        pale: "rgb(var(--pale) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        card: "rgb(var(--card) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        slate: {
          DEFAULT: "rgb(var(--slate) / <alpha-value>)",
          100: "#f1f5f9",
          200: "#e2e8f0",
          300: "#cbd5e1",
          400: "#94a3b8",
          500: "#64748B",
        },
        line: "rgb(var(--line) / <alpha-value>)",
        accent: "#14B8A6",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 3px 0 rgb(0 0 0 / 0.06), 0 1px 2px -1px rgb(0 0 0 / 0.06)",
        "card-hover": "0 16px 40px -12px rgb(37 99 235 / 0.22), 0 6px 12px -6px rgb(37 99 235 / 0.08)",
        "card-elevated":
          "0 24px 60px -16px rgb(37 99 235 / 0.22), 0 10px 20px -10px rgb(15 23 42 / 0.08)",
        panel: "0 40px 90px -24px rgb(37 99 235 / 0.35), 0 16px 32px -16px rgb(15 23 42 / 0.18)",
      },
      keyframes: {
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(16px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        pulseSoft: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.7" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
