import { cva } from "class-variance-authority";

import { cn } from "~/utils/cn"

const badgeVariants = cva(
  "inline-flex shrink-0 items-center whitespace-nowrap rounded-pill border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-brand-600 text-white",
        secondary:
          "border-transparent bg-heading text-white",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground",
        outline: "border-line bg-surface text-heading",
        // UI 2.0: nhãn mang nghĩa (Du học = mực đặc, Trong nước = trắng viền mực — không dùng đỏ)
        neutral: "h-6 gap-1.5 border-line bg-canvas px-2.5 text-fg-secondary",
        urgent: "h-6 gap-1.5 border-brand-200 bg-brand-50 px-2.5 text-brand-600",
        soon: "h-6 gap-1.5 border-soon-line bg-soon-bg px-2.5 text-soon-fg",
        open: "h-6 gap-1.5 border-open-line bg-open-bg px-2.5 text-open-fg",
        abroad: "h-6 gap-1.5 border-abroad-line bg-abroad-bg px-2.5 text-abroad-fg",
        domestic: "h-6 gap-1.5 border-domestic-line bg-domestic-bg px-2.5 text-domestic-fg",
        brand: "h-6 gap-1.5 border-brand-200 bg-brand-50 px-2.5 text-brand-600",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant,
  ...props
}) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
