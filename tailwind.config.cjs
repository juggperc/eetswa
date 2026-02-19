/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/index.html', './src/renderer/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        glass: {
          panel: 'rgba(20, 22, 28, 0.62)',
          border: 'rgba(255, 255, 255, 0.12)',
          text: '#E8E8EA',
          muted: '#909099',
          accent: '#52E57F'
        }
      },
      boxShadow: {
        glow: '0 18px 50px rgba(0, 0, 0, 0.45)'
      }
    }
  },
  plugins: []
};
