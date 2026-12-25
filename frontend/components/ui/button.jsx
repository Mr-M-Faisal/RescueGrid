import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";
const styles = cva(
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:opacity-50",
  {
    variants: { variant: { default: "primary", outline: "outlineBtn" } },
    defaultVariants: { variant: "default" },
  },
);
export function Button({ asChild, variant, className, ...props }) {
  const Component = asChild ? Slot : "button";
  return (
    <Component className={cn(styles({ variant }), className)} {...props} />
  );
}
