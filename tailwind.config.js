/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        custom: ["MyCustomFont", "sans-serif"],
      },
      fontWeight: {
        demi: 600, // Demi-bold weight (optional, you can use any number)
      },
      colors: {
        gaga: "#FFCA22",
        gaga1: "#FFE292",
        gaga2: "#FF008C",
        gaga3: "#F2BBD7",
        gaga4: "#FFd97f",
      },
      screens: {
        xs: "480px",
        sm: "640px",
        md: "768px",
        md2: "820px",
        lg: "1024px",
        lg2: "1280px",
        xl: "1440px",
        xl_1500: "1500px",
        xl2: "1900px",
        xl25: "2560px",
        xxl: "3840px",
      },
      boxShadow: {
        custom: "20px 20px 20px rgba(0, 0, 0, 0.5)",
        gaga1: "10px 10px 15px #FFE292",
      },
    },
  },
  plugins: [require("tailwind-scrollbar-hide")],
};
