/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      boxShadow: {
        card: '0 18px 35px rgba(7, 28, 24, 0.28)',
        glow: '0 0 24px rgba(249, 199, 79, 0.4)',
      },
      keyframes: {
        deal: {
          '0%': { opacity: '0', transform: 'translateY(-24px) scale(0.9) rotate(-4deg)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1) rotate(0deg)' },
        },
        floatIn: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 0 rgba(249, 199, 79, 0)' },
          '50%': { boxShadow: '0 0 28px rgba(249, 199, 79, 0.55)' },
        },
        hezSlide: {
          '0%': { opacity: '0', transform: 'translateX(72px) rotateY(80deg) scale(0.85)' },
          '100%': { opacity: '1', transform: 'translateX(0) rotateY(0deg) scale(1)' },
        },
        shuffleCard: {
          '0%': { opacity: '0', transform: 'translateY(28px) scale(0.78) rotate(-18deg)' },
          '35%': { opacity: '1', transform: 'translateY(-10px) scale(1.08) rotate(14deg)' },
          '70%': { opacity: '1', transform: 'translateY(4px) scale(0.98) rotate(-8deg)' },
          '100%': { opacity: '0', transform: 'translateY(-26px) scale(0.72) rotate(18deg)' },
        },
        cardPlay: {
          '0%': { transform: 'translateY(0) scale(1) rotate(0deg)' },
          '45%': { transform: 'translateY(-18px) scale(1.06) rotate(2deg)' },
          '100%': { transform: 'translateY(0) scale(1) rotate(0deg)' },
        },
        winPop: {
          '0%': { opacity: '0', transform: 'translateY(12px) scale(0.94)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
      },
      animation: {
        deal: 'deal 420ms cubic-bezier(.2,.8,.2,1) both',
        floatIn: 'floatIn 300ms ease-out both',
        pulseGlow: 'pulseGlow 900ms ease-in-out both',
        hezSlide: 'hezSlide 520ms cubic-bezier(.2,.9,.2,1) both',
        shuffleCard: 'shuffleCard 900ms cubic-bezier(.2,.8,.2,1) both',
        cardPlay: 'cardPlay 260ms ease-out both',
        winPop: 'winPop 360ms cubic-bezier(.2,.8,.2,1) both',
      },
    },
  },
  plugins: [],
}
