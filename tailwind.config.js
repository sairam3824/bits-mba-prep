import animate from 'tailwindcss-animate';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bits: {
          blue: '#003366', // BITS Navy Blue
          maroon: '#8B0000', // BITS Maroon
          gold: '#D4A017', // BITS Gold
          dark: '#002147', // Darker Navy
          light: '#F0F4F8', // Light Background
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [animate],
};
