import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[4px] border border-transparent text-sm font-semibold ring-offset-background transition-[color,background-color,border-color,box-shadow,transform] duration-160 ease-soft motion-safe:active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 aria-busy:cursor-progress [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "btn-relief bg-button text-button-foreground border-button-hover/60 hover:bg-button-hover",
        destructive: "btn-relief-soft bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "btn-relief-soft border-input bg-card text-foreground hover:bg-secondary hover:text-secondary-foreground hover:border-primary/30",
        secondary: "btn-relief-soft bg-secondary text-secondary-foreground hover:bg-peach",
        ghost: "text-foreground hover:bg-secondary hover:text-secondary-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        accent: "btn-relief-soft bg-sage text-accent-foreground hover:bg-sage/80",
        soft: "btn-relief-soft bg-peach-soft text-secondary-foreground hover:bg-secondary",
        // Ancienne variante conservée pour compatibilité
        glass: "border-border bg-card/90 text-foreground hover:bg-secondary",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 px-3",
        lg: "h-12 px-6 text-base",
        xl: "h-14 px-8 text-base",
        icon: "h-10 w-10",
        pill: "h-10 px-5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

/** Coins presque droits pour tous les boutons du site (choix de design) */
const SQUARE = "rounded-[4px]"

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
