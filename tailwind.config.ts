
import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./app/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: "1rem", md: "1.5rem", lg: "2rem" },
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        border: {
          DEFAULT: "hsl(var(--border))",
          strong: "hsl(var(--border-strong))",
        },
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: {
          DEFAULT: "hsl(var(--foreground))",
          secondary: "hsl(var(--foreground-secondary))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          hover: "hsl(var(--primary-hover))",
          ink: "hsl(var(--primary-ink))",
          light: "hsl(var(--primary-light))",
          subtle: "hsl(var(--primary-subtle))",
          pastel: "hsl(var(--primary-pastel))",
          "pastel-hover": "hsl(var(--primary-pastel-hover))",
          foreground: "hsl(var(--primary-foreground))",
        },
        link: {
          DEFAULT: "hsl(var(--link))",
          hover: "hsl(var(--link-hover))",
        },
        surface: {
          DEFAULT: "hsl(var(--surface))",
          muted: "hsl(var(--surface))",
        },
        hover: "hsl(var(--hover))",
        selected: "hsl(var(--selected))",
        sidebar: {
          DEFAULT: "hsl(var(--sidebar))",
          foreground: "hsl(var(--sidebar-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          soft: "hsl(var(--destructive-soft))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        warning: {
          DEFAULT: "hsl(var(--warning))",
          soft: "hsl(var(--warning-soft))",
          foreground: "hsl(var(--warning-foreground))",
        },
        info: {
          DEFAULT: "hsl(var(--info))",
          soft: "hsl(var(--info-soft))",
        },
        success: {
          DEFAULT: "hsl(var(--success))",
          soft: "hsl(var(--success-soft))",
          foreground: "hsl(var(--success-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        /* Palette Joyful Family : vif (DEFAULT), pastel (soft), encre lisible (ink) */
        sun: {
          DEFAULT: "hsl(var(--sun))",
          soft: "hsl(var(--sun-soft))",
          ink: "hsl(var(--sun-ink))",
        },
        coral: {
          DEFAULT: "hsl(var(--coral))",
          soft: "hsl(var(--coral-soft))",
          ink: "hsl(var(--coral-ink))",
        },
        mint: {
          DEFAULT: "hsl(var(--mint))",
          soft: "hsl(var(--mint-soft))",
          ink: "hsl(var(--mint-ink))",
        },
        azure: {
          DEFAULT: "hsl(var(--azure))",
          soft: "hsl(var(--azure-soft))",
          ink: "hsl(var(--azure-ink))",
        },
        apricot: {
          DEFAULT: "hsl(var(--apricot))",
          soft: "hsl(var(--apricot-soft))",
          ink: "hsl(var(--apricot-ink))",
        },
      },
      borderRadius: {
        /* Joyful Family : rayons pilotés par la densité (familles / admin compacte) */
        "2xl": "calc(var(--radius-card) + 0.25rem)", /* 18 px : grands blocs d'accueil */
        xl: "var(--radius-card)",                    /* 14 px familles, 8 px admin : cartes */
        lg: "var(--radius-control)",                 /* 10 px familles, 6 px admin : boutons, champs */
        md: "calc(var(--radius-control) - 0.125rem)",/* 8 px / 4 px */
        sm: "var(--radius-badge)",                   /* 6 px / 4 px : badges */
      },
      fontFamily: {
        sans: ['"Inter Variable"', "Inter", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        display: ['"Plus Jakarta Sans Variable"', '"Plus Jakarta Sans"', '"Inter Variable"', "system-ui", "sans-serif"],
      },
      boxShadow: {
        xs: "var(--shadow-xs)",
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
        pop: "var(--shadow-pop)",
      },
      transitionDuration: {
        160: "160ms",
        180: "180ms",
        250: "250ms",
        400: "400ms",
        // Tour de page du programme papier
        450: "450ms",
      },
      transitionTimingFunction: {
        // Démarre vite puis freine doucement : sensation de réactivité
        soft: "cubic-bezier(0.23, 1, 0.32, 1)",
        // Courbe des tiroirs iOS
        drawer: "cubic-bezier(0.32, 0.72, 0, 1)",
        // Déplacement à l'écran (accélère puis freine) : pages du programme papier qui tournent
        move: "cubic-bezier(0.77, 0, 0.175, 1)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "fade-in": {
          from: { opacity: "0", transform: "translateY(4px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "page-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        /* Logo de l'accueil : flottement lent avec une légère bascule (désactivé si mouvement réduit) */
        "logo-bob": {
          "0%, 100%": { transform: "translateY(0) rotate(-4deg)" },
          "50%": { transform: "translateY(-8px) rotate(4deg)" },
        },
        /* Bouton « Feuilleter le programme » : reflet qui balaie le bouton, puis pause */
        "cta-shine": {
          "0%": { transform: "translateX(0) skewX(-20deg)" },
          "22%, 100%": { transform: "translateX(600%) skewX(-20deg)" },
        },
        /* … pendant que le livre bascule, comme une page qu'on tourne */
        "cta-book": {
          "0%, 16%, 100%": { transform: "rotate(0deg)" },
          "5%": { transform: "rotate(-12deg)" },
          "10%": { transform: "rotate(9deg)" },
        },
        shake: {
          "0%, 100%": { transform: "translateX(0)" },
          "10%, 30%, 50%, 70%, 90%": { transform: "translateX(-2px)" },
          "20%, 40%, 60%, 80%": { transform: "translateX(2px)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "shake": "shake 0.5s ease-in-out",
        "fade-in": "fade-in 0.25s cubic-bezier(0.23, 1, 0.32, 1)",
        "fade-in-fast": "fade-in 0.2s cubic-bezier(0.23, 1, 0.32, 1)",
        "page-in": "page-in 0.16s cubic-bezier(0.23, 1, 0.32, 1)",
        "logo-bob": "logo-bob 5s ease-in-out infinite",
        "cta-shine": "cta-shine 6s cubic-bezier(0.77, 0, 0.175, 1) 0.8s infinite",
        "cta-book": "cta-book 6s cubic-bezier(0.77, 0, 0.175, 1) 0.8s infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
  // Survol appliqué seulement sur les appareils qui ont une souris (pas d'état « collé » au doigt)
  future: { hoverOnlyWhenSupported: true },
} satisfies Config;
