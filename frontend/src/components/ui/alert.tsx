import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva(
  "flex items-start gap-3 rounded-xl border p-3.5 text-sm leading-relaxed",
  {
    variants: {
      variant: {
        default: "border-[var(--line)] bg-[var(--bg)] text-[var(--ink)]",
        warning:
          "border-[var(--med)]/35 bg-[var(--medsoft)] text-[var(--ink)]",
        destructive:
          "border-[var(--hi)]/35 bg-[var(--hisoft)] text-[var(--hi)]",
        info: "border-[var(--gold)]/40 bg-[var(--accsoft)] text-[var(--ink)]",
        success:
          "border-[var(--lo)]/35 bg-[var(--losoft)] text-[var(--ink)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface AlertProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {}

export function Alert({ className, variant, ...props }: AlertProps) {
  return (
    <div
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}
