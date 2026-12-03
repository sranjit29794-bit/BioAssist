import animate from "tailwindcss-animate";

/** @type {import('tailwindcss').Config} */
export default {
    darkMode: ["class"],
    content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  theme: {
  	extend: {
  		opacity: Object.fromEntries(Array.from({ length: 101 }, (_, i) => [i, `${i / 100}`])),
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		colors: {
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			},
  			sidebar: {
  				DEFAULT: 'hsl(var(--sidebar-background))',
  				foreground: 'hsl(var(--sidebar-foreground))',
  				primary: 'hsl(var(--sidebar-primary))',
  				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
  				accent: 'hsl(var(--sidebar-accent))',
  				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
  				border: 'hsl(var(--sidebar-border))',
  				ring: 'hsl(var(--sidebar-ring))'
  			},
  			ink: {
  				DEFAULT: '#0B1B2B',
  				soft: '#12283D',
  				line: '#1E3A52',
  				400: '#5B7893'
  			},
  			brand: {
  				DEFAULT: '#0E7490',
  				dark: '#0B5F76',
  				deep: '#0B6E86',
  				50: '#EAF7FB'
  			},
  			aqua: '#22D3EE',
  			mint: '#34D399',
  			canvas: '#F4F8FB',
  			warn: {
  				DEFAULT: '#F59E0B',
  				ink: '#B45309'
  			},
  			danger: {
  				DEFAULT: '#DC2626',
  				soft: '#EF4444'
  			},
  			success: '#10B981'
  		},
  		fontFamily: {
  			heading: ['var(--font-heading)'],
  			body: ['var(--font-body)'],
  			display: ['var(--font-display)'],
  			mono: ['var(--font-mono)'],
  			sans: ['var(--font-body)']
  		},
  		boxShadow: {
  			card: '0 1px 2px rgba(11,27,43,0.04), 0 12px 32px -20px rgba(11,27,43,0.25)',
  			lift: '0 2px 4px rgba(11,27,43,0.05), 0 22px 44px -26px rgba(11,27,43,0.35)',
  			glow: '0 10px 34px -14px rgba(14,116,144,0.55)',
  			glass: '0 1px 0 rgba(255,255,255,0.6) inset, 0 18px 40px -28px rgba(11,27,43,0.35)'
  		},
  		backgroundImage: {
  			signature: 'linear-gradient(135deg, #0E7490 0%, #22D3EE 60%, #34D399 100%)',
  			'signature-primary': 'linear-gradient(135deg, #0E7490 0%, #0B6E86 52%, #0C7A6B 100%)',
  			'signature-soft': 'linear-gradient(135deg, rgba(14,116,144,0.14) 0%, rgba(34,211,238,0.14) 60%, rgba(52,211,153,0.14) 100%)'
  		},
  		keyframes: {
  			'accordion-down': {
  				from: { height: '0' },
  				to: { height: 'var(--radix-accordion-content-height)' }
  			},
  			'accordion-up': {
  				from: { height: 'var(--radix-accordion-content-height)' },
  				to: { height: '0' }
  			},
  			shimmer: {
  				'0%': { backgroundPosition: '200% 0' },
  				'100%': { backgroundPosition: '-200% 0' }
  			},
  			float: {
  				'0%, 100%': { transform: 'translateY(0)' },
  				'50%': { transform: 'translateY(-6px)' }
  			}
  		},
  		animation: {
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out',
  			float: 'float 6s ease-in-out infinite'
  		}
  	}
  },
  plugins: [animate],
}
