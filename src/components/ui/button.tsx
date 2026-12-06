import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-transparent text-sm font-semibold ring-offset-background transition-[color,background-color,border-color,box-shadow,transform] duration-160 ease-soft motion-safe:active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 aria-busy:cursor-progress [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /* Principal : violet pastel, texte encre (9.3:1). Aucun violet vif sur les boutons */
        default: "bg-primary-pastel text-foreground shadow-xs hover:bg-primary-pastel-hover",
        /* Suppression : rouge fonctionnel, discret mais identifiable */
        destructive: "border-destructive/35 bg-card text-destructive hover:bg-destructive-soft hover:border-destructive/60",
        /* Secondaire : fond blanc, bordure fine, texte encre */
        outline: "border-border-strong bg-card text-foreground hover:bg-hover hover:border-primary-light",
        secondary: "bg-primary-subtle text-foreground hover:bg-primary-light/50",
        /* Tertiaire : transparent, texte encre, lavande au survol */
        ghost: "text-foreground hover:bg-primary-subtle",
        link: "h-auto px-0 text-link underline-offset-4 hover:text-link-hover hover:underline",
        /* Accent chaleureux : jaune solaire, texte encre (9.8:1) — appels à l'action secondaires */
        accent: "bg-sun text-foreground shadow-xs hover:bg-sun/85",
        soft: "bg-hover text-foreground hover:bg-primary-subtle",
        // Ancienne variante conservée pour compatibilité
        glass: "border-border-strong bg-card text-foreground hover:bg-hover",
      },
      size: {
        /* Mobile : cibles ≥ 40 px. Ordinateur : hauteurs pilotées par la densité
           (familles 38 / 32 / 44 px ; administration 32 / 28 / 36 px, police 12 px) */
        default: "h-10 px-4 md:h-[var(--btn-h)] md:px-3.5 md:text-[length:var(--btn-fs)]",
        sm: "h-9 px-3 text-[13px] md:h-[var(--btn-h-sm)] md:px-2.5 md:text-[length:var(--btn-fs-sm)]",
        lg: "h-11 px-5 md:h-[var(--btn-h-lg)] md:px-4",
        xl: "h-12 px-6 text-[15px] md:h-12",
        icon: "h-10 w-10 md:h-[var(--btn-h)] md:w-[var(--btn-h)]",
        pill: "h-10 px-4 md:h-[var(--btn-h)]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

/** Rayon unique des boutons (10 px familles, 6 px administration ; jamais de pilule) */
const SQUARE = "rounded-lg"

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  /** Affiche un indicateur de chargement et désactive le bouton */
  loading?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, disabled, children, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    if (asChild) {
      return (
        <Comp className={cn(buttonVariants({ variant, size, className }), SQUARE)} ref={ref} {...props}>
          {children}
        </Comp>
      )
    }
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }), SQUARE)}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading && <Loader2 className="animate-spin" aria-hidden="true" />}
        {children}
      </Comp>
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
