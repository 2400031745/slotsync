/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./src/**/*.{js,jsx}', './public/index.html'],
  theme: {
    extend: {
      colors: {
        // Strict SlotSync Signature Palette: Snow White + Cobalt Blue + Radium
        snow: {
          DEFAULT: '#F5F9FF',
          pure: '#FFFFFF',
          frost: '#EEF4FF',
          mist: '#E3ECFA',
        },
        cobalt: {
          DEFAULT: '#0047AB',
          bright: '#1462E8',
          sky: '#2F80FF',
          deep: '#002D72',
          ink: '#08172E',
          ice: '#DCEBFF',
        },
        radium: {
          DEFAULT: '#24F08E',
          vivid: '#39FF14',
          soft: '#B9FFE0',
          deep: '#009E56',
        },
        // Backwards-compatible semantic aliases mapped to the new palette
        brand: {
          primary: '#0047AB',
          'primary-dark': '#002D72',
          secondary: '#1462E8',
          accent: '#24F08E',
          lavender: '#EAF2FF',
          navy: '#08172E',
          slate: '#08172E',
        },
        surface: {
          bg: '#F5F9FF',
          card: '#FFFFFF',
          border: 'rgba(0, 71, 171, 0.12)',
        },
        semantic: {
          success: '#00B86B',
          warning: '#D97706',
          danger: '#E11D48',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', 'Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"SF Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glass: '0 18px 46px -22px rgba(0, 71, 171, 0.20), 0 2px 6px rgba(0, 71, 171, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.96)',
        'glass-hover': '0 26px 60px -22px rgba(0, 71, 171, 0.28), 0 0 0 1px rgba(36, 240, 142, 0.28), inset 0 1px 0 rgba(255, 255, 255, 1)',
        'cobalt-glow': '0 14px 36px -10px rgba(0, 71, 171, 0.45), 0 0 0 1px rgba(255,255,255,0.22) inset',
        'radium-glow': '0 10px 30px -8px rgba(36, 240, 142, 0.55)',
      },
      borderRadius: {
        '2xl': '1.25rem',
        '3xl': '1.75rem',
      },
    },
  },
  plugins: [],
};
