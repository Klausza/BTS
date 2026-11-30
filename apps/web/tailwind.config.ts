import type { Config } from 'tailwindcss';

const v = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`;

export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: v('bg'),
        surface: v('surface'),
        primary: v('primary'),
        accent: v('accent'),
        soft: v('soft'),
        ink: v('text'),
      },
      fontFamily: {
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        script: ['var(--font-script)', 'cursive'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgb(var(--c-accent) / 0.25), 0 10px 40px -10px rgb(var(--c-primary) / 0.6)',
        neon: '0 0 12px rgb(var(--c-accent) / 0.55), inset 0 0 8px rgb(var(--c-accent) / 0.25)',
      },
    },
  },
  plugins: [],
} satisfies Config;
