/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // Deep growth teal — the primary brand color. Deliberately not another
        // indigo/purple SaaS default: this is a coaching product about growth.
        pine: {
          50: "#F3FAF7",
          100: "#E4F2EC",
          200: "#C3E3D6",
          400: "#4E9C86",
          500: "#2C8C73",
          600: "#1F6F5C",
          700: "#175647",
          800: "#14453A",
          900: "#0F332B",
        },
        // Warm gold — the accent used for highlights, badges, and "you already have this" moments.
        gold: {
          50: "#FCF6E9",
          100: "#FCEFD2",
          400: "#E3B34A",
          500: "#D89B2A",
          600: "#B87F1C",
        },
        // Coral — used sparingly for high-priority gaps only, never as decoration.
        coral: {
          50: "#FBEEEC",
          100: "#FBE4E1",
          500: "#C1443B",
          600: "#A6362E",
        },
        // Warm sage-white background — not the generic cream/terracotta AI default.
        paper: "#F5F7F4",
        ink: "#16302B",
      },
      fontFamily: {
        display: ["Fraunces", "serif"],
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["IBM Plex Mono", "monospace"],
      },
    },
  },
  plugins: [],
};
