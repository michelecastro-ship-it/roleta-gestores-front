/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: '#073763',
          deep: '#05294b',
          royal: '#1C4587',
          steel: '#2b5ca6',
          ice: '#eef4fa',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(7, 55, 99, 0.06), 0 1px 2px rgba(7, 55, 99, 0.04)',
        elevated: '0 10px 30px -10px rgba(7, 55, 99, 0.16)',
      },
    },
  },
  plugins: [],
};
