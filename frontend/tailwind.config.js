/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ["class"],
    content: [
        "./src/**/*.{js,jsx,ts,tsx}",
        "./public/index.html",
    ],
    theme: {
        extend: {
            fontFamily: {
                serif: ['"Bodoni Moda"', 'ui-serif', 'Georgia', 'serif'],
                display: ['"Bodoni Moda"', 'ui-serif', 'serif'],
                heading: ['"Cabinet Grotesk"', '"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
                sans: ['"Satoshi"', '"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
                mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
            },
            colors: {
                ink: '#0A0A0A',
                paper: '#FAF9F6',
                panic: '#FF0033',
                blaze: '#FF3B30',
                volt: '#007AFF',
                neon: '#00FF66',
                stone: '#8C8C8C',
                background: 'hsl(var(--background))',
                foreground: 'hsl(var(--foreground))',
                card: {
                    DEFAULT: 'hsl(var(--card))',
                    foreground: 'hsl(var(--card-foreground))',
                },
                popover: {
                    DEFAULT: 'hsl(var(--popover))',
                    foreground: 'hsl(var(--popover-foreground))',
                },
                primary: {
                    DEFAULT: 'hsl(var(--primary))',
                    foreground: 'hsl(var(--primary-foreground))',
                },
                secondary: {
                    DEFAULT: 'hsl(var(--secondary))',
                    foreground: 'hsl(var(--secondary-foreground))',
                },
                muted: {
                    DEFAULT: 'hsl(var(--muted))',
                    foreground: 'hsl(var(--muted-foreground))',
                },
                accent: {
                    DEFAULT: 'hsl(var(--accent))',
                    foreground: 'hsl(var(--accent-foreground))',
                },
                destructive: {
                    DEFAULT: 'hsl(var(--destructive))',
                    foreground: 'hsl(var(--destructive-foreground))',
                },
                border: 'hsl(var(--border))',
                input: 'hsl(var(--input))',
                ring: 'hsl(var(--ring))',
            },
            borderRadius: {
                lg: 'var(--radius)',
                md: 'calc(var(--radius) - 2px)',
                sm: 'calc(var(--radius) - 4px)',
            },
            keyframes: {
                'accordion-down': { from: { height: '0' }, to: { height: 'var(--radix-accordion-content-height)' } },
                'accordion-up': { from: { height: 'var(--radix-accordion-content-height)' }, to: { height: '0' } },
                'radar-pulse': {
                    '0%': { transform: 'scale(1)', opacity: '0.9' },
                    '100%': { transform: 'scale(2.6)', opacity: '0' },
                },
                'sos-flash': {
                    '0%,100%': { backgroundColor: 'transparent' },
                    '50%': { backgroundColor: 'rgba(255,0,51,0.15)' },
                },
                'ticker': {
                    '0%': { transform: 'translateX(0)' },
                    '100%': { transform: 'translateX(-50%)' },
                },
            },
            animation: {
                'accordion-down': 'accordion-down 0.2s ease-out',
                'accordion-up': 'accordion-up 0.2s ease-out',
                'radar-pulse': 'radar-pulse 1.8s ease-out infinite',
                'sos-flash': 'sos-flash 1s ease-in-out infinite',
                'ticker': 'ticker 40s linear infinite',
            },
        },
    },
    plugins: [require("tailwindcss-animate")],
};
