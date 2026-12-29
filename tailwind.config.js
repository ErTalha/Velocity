/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        vel: {
          bg: '#070b14',
          surface: '#0f172a',
          accent: '#ff5a1f',
          cyan: '#22d3ee',
          gold: '#fbbf24'
        }
      },
      fontFamily: {
        display: ['"Segoe UI"', 'system-ui', '-apple-system', 'sans-serif']
      }
    }
  },
  plugins: []
};
