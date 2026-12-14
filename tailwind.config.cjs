/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        studio: {
          bg: '#0f1117',
          panel: '#161923',
          surface: '#1e2230',
          border: '#2c3245',
          accent: '#6366f1',
          accentHover: '#818cf8',
        },
      },
    },
  },
  plugins: [],
};
