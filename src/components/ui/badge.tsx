import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "sage" | "lavender" | "dark" | "outline" | "warning";
}

const badgeStyles: Record<NonNullable<BadgeProps["variant"]>, string> = {
  default: "bg-[#F0EDE5] text-[#263238] border-transparent",
  sage: "bg-[#E9EFE9] text-[#17252C] border-[#C9D8C9]",
  lavender: "bg-[#EFEBF7] text-[#17252C] border-[#D4CAE6]",
  dark: "bg-[#17252C] text-[#F5F3EE] border-transparent",
  outline: "bg-white text-[#263238] border-[#D9D4C9]",
  warning: "bg-[#FBF1EE] text-[#8F3527] border-[#EAC6BC]",
};

export function Badge({
  className,
  variant = "default",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        badgeStyles[variant],
        className
      )}
      {...props}
    />
  );
}
