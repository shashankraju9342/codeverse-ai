"use client";
import { useHydrated } from "@/hooks/use-hydrated";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const variants = cva("button", {
  variants: {
    variant: { default: "primary", secondary: "secondary", ghost: "ghost", danger: "danger" },
    size: { default: "", sm: "small" },
  },
  defaultVariants: { variant: "default", size: "default" },
});
export function Button({
  className,
  variant,
  size,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof variants>) {
  const hydrated = useHydrated();
  return (
    <button
      className={cn(variants({ variant, size }), className)}
      {...props}
      disabled={!hydrated || props.disabled}
    />
  );
}
