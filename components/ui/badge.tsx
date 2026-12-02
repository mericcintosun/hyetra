import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// D2 gallery: badges are small solid rectangles, square cornered. No tinted
// border-plus-wash pills; state colors (OK, WARN, BAD) only mark state.
const badgeVariants = cva(
  "inline-flex items-center rounded-none px-2 py-1 text-[11px] font-bold uppercase tracking-[0.08em]",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        ink: "bg-foreground text-background",
        secondary: "bg-secondary text-secondary-foreground",
        outline: "border-2 border-foreground text-foreground",
        ok: "bg-ok text-background",
        warn: "bg-warn text-background",
        destructive: "bg-bad text-background",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

function Badge({ className, variant, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
