/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        base: '#08090C',
        surface: '#11131A',
        elevated: '#161820',
        accent: {
          DEFAULT: '#10B981',
          hover:   '#0EA472',
          dim:     'rgba(16,185,129,0.12)',
          glow:    'rgba(16,185,129,0.25)',
        },
        nm: {
          amber:  '#F59E0B',
          red:    '#EF4444',
          indigo: '#6366F1',
        },
        text: {
          primary:   '#F9FAFB',
          secondary: '#D1D5DB',
          muted:     '#6B7280',
          faint:     '#374151',
        },
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      fontWeight: {
        '500': '500',
        '600': '600',
        '700': '700',
        '800': '800',
        '900': '900',
      },
      borderRadius: {
        card: '12px',
      },
      boxShadow: {
        card:  '0 4px 24px rgba(0,0,0,0.4)',
        glow:  '0 0 0 1px rgba(16,185,129,0.25), 0 4px 24px rgba(16,185,129,0.25)',
        modal: '0 24px 64px rgba(0,0,0,0.7)',
      },
      keyframes: {
        float1: { '0%,100%': { transform: 'translateY(0px)' }, '50%': { transform: 'translateY(-14px)' } },
        float2: { '0%,100%': { transform: 'translateY(-4px)' }, '50%': { transform: 'translateY(-18px)' } },
        float3: { '0%,100%': { transform: 'translateY(-2px)' }, '50%': { transform: 'translateY(-12px)' } },
        marquee:  { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(-50%)' } },
        aurora:   { '0%,100%': { opacity: '0.5', transform: 'scale(1) rotate(0deg)' }, '50%': { opacity: '0.8', transform: 'scale(1.12) rotate(4deg)' } },
        'slide-up': { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0%)' } },
        shimmer:  { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
        pulse2:   { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.4 } },
      },
      animation: {
        float1:   'float1 6s ease-in-out infinite',
        float2:   'float2 8s ease-in-out infinite 1s',
        float3:   'float3 7s ease-in-out infinite 2s',
        marquee:  'marquee 25s linear infinite',
        'marquee-rev': 'marquee 20s linear infinite reverse',
        aurora:   'aurora 8s ease-in-out infinite',
        'slide-up': 'slide-up 0.55s cubic-bezier(0.16,1,0.3,1) both',
        shimmer:  'shimmer 2s linear infinite',
        pulse2:   'pulse2 2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
