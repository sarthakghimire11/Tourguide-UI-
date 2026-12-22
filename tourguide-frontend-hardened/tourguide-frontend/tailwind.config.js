/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        peak: {
          50:"#f0f9ff",100:"#e0f2fe",200:"#bae6fd",300:"#7dd3fc",
          400:"#38bdf8",500:"#0ea5e9",600:"#0284c7",700:"#0369a1",
          800:"#075985",900:"#0c4a6e",
        },
        summit: {
          50:"#fefce8",100:"#fef9c3",400:"#facc15",500:"#eab308",
          600:"#ca8a04",700:"#a16207",
        },
        earth: {
          50:"#fafaf9",100:"#f5f5f4",200:"#e7e5e4",300:"#d6d3d1",
          400:"#a8a29e",500:"#78716c",600:"#57534e",700:"#44403c",
          800:"#292524",900:"#1c1917",
        },
        forest: {
          50:"#f0fdf4",500:"#22c55e",600:"#16a34a",700:"#15803d",
        },
      },
      fontFamily: {
        display: ["'Playfair Display'", "Georgia", "serif"],
        body:    ["'Inter'", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card:       "0 2px 8px 0 rgba(0,0,0,0.08)",
        "card-hover":"0 8px 24px 0 rgba(0,0,0,0.14)",
      },
    },
  },
  plugins: [],
};
