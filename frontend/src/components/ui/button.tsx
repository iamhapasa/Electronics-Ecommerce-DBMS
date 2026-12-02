import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap font-medium transition-transform duration-300 ease-out disabled:pointer-events-none disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-white/30",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        liquid: "liquid-glass",
        solid: "bg-[linear-gradient(90deg,#9f7aea_0%,#5b4cf0_48%,#2f1fce_100%)] text-white shadow-[0_18px_40px_rgba(91,76,240,0.22)]",
        outline: "bg-white text-slate-900",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants>;

function Button({ className, variant, ...props }: ButtonProps) {
  return (
    <button className={cn(buttonVariants({ variant }), className)} {...props} />
  );
}

export { Button, buttonVariants };
