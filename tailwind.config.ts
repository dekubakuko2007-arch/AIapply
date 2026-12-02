import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { ink: "#080a0f", panel: "#10141d", line: "#202735", muted: "#8b95a7", accent: "#a6f36b" }, boxShadow: { glow: "0 0 50px rgba(166,243,107,.10)" } } },
  plugins: []
};
export default config;