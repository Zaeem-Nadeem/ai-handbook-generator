import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        body: ['var(--font-roboto-slab)', 'serif'],
      },
      colors: {
        foreground: 'rgb(var(--foreground-rgb))',
        'bg-start': 'rgb(var(--background-start-rgb))',
        'bg-end': 'rgb(var(--background-end-rgb))',
      },
    },
  },
  plugins: [],
};

export default config;
