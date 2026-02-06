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
        'in': 'fadeIn 0.5s ease-out forwards',
        'out': 'fadeOut 0.5s ease-in forwards',
        'fade-in': 'fadeIn 0.4s ease-out forwards', // Added for Dashboard
        'slide-in-from-bottom-2': 'slideInBottom 0.4s ease-out forwards', // Added for Dashboard
        'slide-in-from-bottom-4': 'slideInBottom 0.6s ease-out forwards',
        'slide-in-from-top-2': 'slideInTop 0.2s ease-out forwards',
        'zoom-in-95': 'zoomIn 0.3s ease-out forwards', // Added for Modals/Forms
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        fadeOut: {
          '0%': { opacity: '1' },
          '100%': { opacity: '0' },
        },
        slideInBottom: {
          '0%': { transform: 'translateY(1rem)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        slideInTop: {
          '0%': { transform: 'translateY(-0.5rem)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        zoomIn: {
          '0%': { transform: 'scale(0.95)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      typography: ({ theme }) => ({
        DEFAULT: {
          css: {
            '--tw-prose-body': theme('colors.nds.steel'),
            '--tw-prose-headings': theme('colors.nds.navy'),
            '--tw-prose-links': '#2563eb', 
            '--tw-prose-bold': theme('colors.nds.navy'),
            '--tw-prose-counters': theme('colors.nds.steel'),
            '--tw-prose-bullets': theme('colors.nds.steel'),
            code: {
              color: theme('colors.nds.navy'),
              backgroundColor: theme('colors.slate.100'),
              paddingLeft: '0.25rem',
              paddingRight: '0.25rem',
              paddingTop: '0.125rem',
              paddingBottom: '0.125rem',
              borderRadius: '0.25rem',
              fontWeight: '400',
            },
            'code::before': { content: 'none' },
            'code::after': { content: 'none' },
            pre: {
              backgroundColor: 'transparent',
              padding: '0',
              margin: '0',
            },
          },
        },
      }),
    }
  },
  plugins: [
    require('@tailwindcss/typography'),
    require('tailwindcss-animate'),
  ],
}