import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva } from "class-variance-authority";

import { cn } from "~/utils/cn"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-pill text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // UI 2.0: Chính (đỏ đặc chỉ dùng cho hành động chính)
        default:
          "bg-brand-600 text-white hover:bg-brand-700",
        // UI 2.0: Phụ (mực đặc #1D1D1F, chữ trắng)
        secondary:
          "bg-heading text-white hover:bg-heading/90",
        // UI 2.0: Viền (nền trắng, viền #D1D5DB, chữ mực)
        outline:
          "border border-line-strong bg-surface text-heading hover:bg-hover",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        ghost: "text-fg-secondary hover:bg-hover hover:text-heading",
        subtle: "text-fg-secondary hover:bg-brand-50 hover:text-brand-600",
        link: "text-brand-600 underline-offset-4 hover:text-brand-700 hover:underline",
      },
      size: {
        default: "h-control px-5 py-2",
        sm: "h-9 px-4 text-xs",
        lg: "h-12 px-6 text-base",
        icon: "size-10",
        // Nút tròn 40px trong header (chuông thông báo, nút đóng)
        "icon-lg": "size-10 rounded-pill [&_svg]:size-[18px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

const Button = React.forwardRef(({ className, variant, size, asChild = false, loading = false, disabled, children, ...props }, ref) => {
  const Comp = asChild ? Slot : "button"
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, className }))}
      ref={ref}
      disabled={!asChild ? Boolean(disabled || loading) : disabled}
      aria-busy={loading || undefined}
      {...props}
    >
      {!asChild && loading ? (
        <>
          <span
            aria-hidden="true"
            className="size-4 shrink-0 animate-spin rounded-pill border-2 border-current border-t-transparent"
          />
          {children}
        </>
      ) : (
        children
      )}
    </Comp>
  )
})
Button.displayName = "Button"

export { Button, buttonVariants }
