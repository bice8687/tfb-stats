/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: { 950: "#0a0d13", 900: "#111620", 850: "#161c28", 800: "#1c2331", 700: "#283142", 600: "#3a4558", 500: "#566176", 400: "#8792a6", 300: "#aeb7c6", 200: "#d3d9e3", 100: "#eef1f5" },
        allied: { DEFAULT: "#338ced", soft: "#1b3556", ink: "#9cc8f7" },
        axis: { DEFAULT: "#eb6263", soft: "#4a1f24", ink: "#f4a9a9" },
        amber: { DEFAULT: "#d9a441", soft: "#3d3017" },
        gold: "#e3b341", silver: "#b9c2cf", bronze: "#c98a55",
        win: { DEFAULT: "#0aac23", soft: "#12341b", ink: "#7fdc8d" },
        loss: { DEFAULT: "#dc3c3d", soft: "#3f1a1c", ink: "#f19c9c" },
        draw: { DEFAULT: "#7b8597", soft: "#262c37", ink: "#c3c9d4" },
      },
      fontFamily: {
        display: ['"Oswald"', "Impact", "system-ui", "sans-serif"],
        sans: ['"Inter"', "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "Menlo", "monospace"],
      },
    },
  },
  plugins: [],
};
