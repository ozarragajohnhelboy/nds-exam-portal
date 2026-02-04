/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        nds: {
          navy: '#1B263B',   // Deep background navy
          steel: '#415A77',  // Accent/border blue
          silver: '#E0E1DD', // Light text/accents
          white: '#FFFFFF',  // Pure white for inputs/logo
          glass: 'rgba(255, 255, 255, 0.1)', // Subtle transparency
        }
      },
      animation: {
        'pulse-fast': 'pulse 1s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'in': 'fadeIn 0.5s ease-out',
        'slide-in-from-bottom-4': 'slideInBottom 0.5s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideInBottom: {
          '0%': { transform: 'translateY(1rem)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
      },
      // Configures the 'prose' class for rendered HTML content
      typography: {
        DEFAULT: {
          css: {
            color: '#415A77', // nds-steel
            h2: { color: '#1B263B', fontWeight: '800' },
            strong: { color: '#1B263B' },
            code: {
              color: '#1B263B',
              backgroundColor: '#f1f5f9',
              padding: '2px 4px',
              borderRadius: '4px',
            },
            'code::before': { content: 'none' },
            'code::after': { content: 'none' },
          },
        },
      },
    }
  },
  plugins: [
    require('@tailwindcss/typography'),
  ],
}