import * as React from "react";
import { cn } from "@/lib/utils";

// D2 gallery: a square field on white with a heavy ink rule underneath.
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      className={cn(
        "flex h-14 w-full rounded-none border-0 border-b-2 border-foreground bg-surface px-4 text-lg font-medium transition-colors placeholder:text-muted-foreground focus-visible:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}

export { Input };
