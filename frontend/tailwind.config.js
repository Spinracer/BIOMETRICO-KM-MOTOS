/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['DM Sans', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        brand: {
          50:  '#eef5ff',
          100: '#d9e9ff',
          200: '#bcd5ff',
          300: '#8eb8ff',
          400: '#5a8fff',
          500: '#2563eb',
          600: '#1d4ed8',
          700: '#1a3fc4',
          800: '#1e3a9f',
          900: '#1e337d',
        },
      },
    },
  },
  plugins: [],
}
