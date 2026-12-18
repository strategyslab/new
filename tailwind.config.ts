import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: { extend: { colors: { bg: "#0a0b0f", card: "#14161d", line: "#232633", ink: "#f5f6fa", mut: "#8a8f9e", acc: "#7b7cff" }, fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] } } },
  plugins: [],
} satisfies Config;
