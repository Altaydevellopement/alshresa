import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1 whitespace-nowrap rounded-sm border px-2 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 [&_svg]:size-3 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-transparent bg-primary-subtle text-primary-ink",
        destructive: "border-transparent bg-destructive-soft text-destructive",
        outline: "border-border-strong bg-card text-foreground-secondary",
        success: "border-transparent bg-success-soft text-success",
        warning: "border-transparent bg-warning-soft text-warning",
        info: "border-transparent bg-info-soft text-info",
        neutral: "border-transparent bg-surface text-foreground-secondary",
        coral: "border-transparent bg-coral-soft text-coral-ink",
        sun: "border-transparent bg-sun-soft text-sun-ink",
        mint: "border-transparent bg-mint-soft text-mint-ink",
        azure: "border-transparent bg-azure-soft text-azure-ink",
        blush: "border-transparent bg-blush-soft text-blush-ink",
        lavender: "border-transparent bg-lavender text-primary-ink",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
