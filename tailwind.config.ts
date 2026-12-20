import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#F5F3ED",
        surface: "#FFFFFF",
        subtle: "#EBE8E0",
        rail: "#F5F3ED",
        border: {
          DEFAULT: "#E5E1D8",
          strong: "#D5CFC3",
        },
        ink: {
          DEFAULT: "#24231F",
          secondary: "#77756E",
          muted: "#8C8980",
        },
        accent: {
          DEFAULT: "#C66B43",
          hover: "#AF5B37",
          soft: "#F7ECE6",
          line: "#E8CABB",
        },
        sage: {
          DEFAULT: "#78836A",
          hover: "#636D56",
          soft: "#EFF1EC",
          line: "#CFD5C7",
        },
        amber: {
          DEFAULT: "#9E7835",
          soft: "#F6F0E3",
          line: "#E3D4B6",
        },
        crimson: {
          DEFAULT: "#A84C42",
          soft: "#F6EAE8",
          line: "#E1C2BE",
        },
        slateinfo: {
          DEFAULT: "#5E635D",
          soft: "#EDEEEA",
          line: "#D2D5CE",
        },
      },
      fontFamily: {
        sans: ["var(--font-manrope)", "Manrope", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-space-grotesk)", "Space Grotesk", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["var(--font-space-grotesk)", "Space Grotesk", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
      },
      boxShadow: {
        card: "0 1px 0 rgba(36, 35, 31, 0.03)",
        pop: "0 10px 30px -8px rgba(36, 35, 31, 0.12), 0 1px 2px rgba(36, 35, 31, 0.05)",
      },
    },
  },
  plugins: [],
};

export default config;
