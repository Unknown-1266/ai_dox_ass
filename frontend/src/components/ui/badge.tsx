import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "bg-[var(--accsoft)] text-[var(--acc)]",
        neutral: "bg-[var(--bg)] text-[var(--mute)] border border-[var(--line)]",
        high: "bg-[var(--hisoft)] text-[var(--hi)]",
        medium: "bg-[var(--medsoft)] text-[var(--med)]",
        low: "bg-[var(--losoft)] text-[var(--lo)]",
        outline: "border border-[var(--line)] text-[var(--ink)] bg-transparent",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
