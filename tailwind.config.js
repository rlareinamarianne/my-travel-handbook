/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './index.html',
    './*.js',
    '!./tailwind.config.js',
    '!./sw.js',
  ],
  theme: {
    extend: {
      colors: {
        cream: {
          50: '#FFFFFF',
          100: '#F7F8F5',
          200: '#E6EDE8',
          300: '#DCE3DE',
        },
        ink: {
          DEFAULT: '#2C3E35',
          muted: '#64756C',
          light: '#889990',
        },
        forest: {
          sage: '#6B8E78',
          'sage-dark': '#567561',
          'sage-soft': '#E6EDE8',
          rose: '#D98A6C',
          'rose-dark': '#C27355',
          'rose-soft': '#FBF0EC',
          slate: '#6E8A82',
          'slate-dark': '#4E6B62',
          'slate-soft': '#E6EDE8',
          ochre: '#B8986E',
          'ochre-dark': '#9A7D56',
          'ochre-soft': '#F3EFE7',
          lavender: '#7E8F85',
          'lavender-soft': '#ECF1EE',
        },
      },
      fontFamily: {
        sans: ['"Noto Sans TC"', 'system-ui', 'sans-serif'],
        serif: ['"Noto Serif TC"', 'Georgia', 'serif'],
        display: ['"Cormorant Garamond"', '"Noto Serif TC"', 'serif'],
      },
      boxShadow: {
        soft: '0 10px 30px -12px rgba(44, 62, 53, 0.09)',
        card: '0 2px 14px -4px rgba(44, 62, 53, 0.06)',
      },
    },
  },
  plugins: [],
};
