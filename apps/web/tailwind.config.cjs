/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'hob-indigo': '#1E1B4B',
        'hob-gold': '#F5B947',
        'hob-cream': '#FAF7F2',
        'hob-charcoal': '#2C2A2E',
        'hob-sage': '#A8C4A2',
        'hob-terracotta': '#D67D5C',
      },
      keyframes: {
        sheetUp: { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0)' } },
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        fadeUp: { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'none' } },
        scaleIn: { from: { opacity: '0', transform: 'scale(0.96)' }, to: { opacity: '1', transform: 'none' } },
        toastIn: { from: { opacity: '0', transform: 'translateX(16px)' }, to: { opacity: '1', transform: 'none' } },
      },
      // `backwards` only holds the first frame, so no transform is left on the element afterwards
      // (a leftover transform would trap position: fixed children such as modals)
      animation: {
        'fade-in': 'fadeIn 150ms ease-out',
        'fade-up': 'fadeUp 240ms cubic-bezier(0.2, 0.8, 0.2, 1) backwards',
        'scale-in': 'scaleIn 160ms ease-out backwards',
        'toast-in': 'toastIn 220ms ease-out backwards',
        'sheet-up': 'sheetUp 200ms ease-out',
      },
      fontFamily: {
        serif: ['Fraunces', 'Lora', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
};
