import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?:
    | "primary"
    | "secondary"
    | "outline"
    | "ghost"
    | "danger"
    | "sage"
    | "lavender";
  size?: "sm" | "md" | "lg" | "icon";
  loading?: boolean;
}

const variantClasses: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary:
    "bg-[#17252C] text-[#F5F3EE] hover:bg-[#233741] active:bg-[#111c22] shadow-sm",
  secondary:
    "bg-[#ECE9E1] text-[#17252C] hover:bg-[#E1DDD3] active:bg-[#D7D2C6]",
  outline:
    "border border-[#D5D0C5] bg-white text-[#17252C] hover:bg-[#F9F8F5] hover:border-[#B8B2A5]",
  ghost:
    "bg-transparent text-[#263238] hover:bg-[#ECE9E1]/70",
  danger:
    "bg-[#B84A39] text-white hover:bg-[#9E3D2E] shadow-sm",
  sage:
    "bg-[#E9EFE9] text-[#17252C] border border-[#C6D4C6] hover:bg-[#DCE7DC]",
  lavender:
    "bg-[#DAD3E8] text-[#17252C] hover:bg-[#CEC5E1]",
};

const sizeClasses: Record<NonNullable<ButtonProps["size"]>, string> = {
  sm: "h-8 px-3 text-xs rounded-xl gap-1.5",
  md: "h-10 px-4 text-sm rounded-xl gap-2",
  lg: "h-12 px-6 text-sm rounded-2xl gap-2",
  icon: "h-10 w-10 rounded-xl p-0 justify-center",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      children,
      type = "button",
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={cn(
          "inline-flex items-center justify-center font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#17252C]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F3EE] disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      >
        {loading && (
          <span
            aria-hidden="true"
            className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        )}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";
