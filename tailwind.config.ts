import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#22343c",
        cream: "#fffaf0",
        sky: "#cceaf3",
        mint: "#cdebd7",
        sun: "#ffd66b",
        coral: "#ff806c",
        navy: "#17465b"
      },
      boxShadow: { soft: "0 12px 34px rgba(35, 72, 83, .10)" },
      borderRadius: { xl2: "1.4rem" }
    }
  },
  plugins: []
} satisfies Config;
