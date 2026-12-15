import * as React from "react";
import { cn } from "@/lib/utils";

export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn(
      "block text-xs font-medium uppercase tracking-wider text-[#737C7D] mb-1.5",
      className
    )}
    {...props}
  />
));
Label.displayName = "Label";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "flex h-10 w-full rounded-xl border border-[#D9D4C9] bg-white px-3.5 py-2 text-sm text-[#17252C] placeholder:text-[#9AA1A2] transition-colors focus-visible:outline-none focus-visible:border-[#17252C] focus-visible:ring-2 focus-visible:ring-[#17252C]/15 disabled:cursor-not-allowed disabled:bg-[#F5F3EE] disabled:opacity-60",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-[96px] w-full rounded-xl border border-[#D9D4C9] bg-white px-3.5 py-2.5 text-sm text-[#17252C] placeholder:text-[#9AA1A2] transition-colors focus-visible:outline-none focus-visible:border-[#17252C] focus-visible:ring-2 focus-visible:ring-[#17252C]/15 disabled:cursor-not-allowed disabled:bg-[#F5F3EE] disabled:opacity-60",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "flex h-10 w-full rounded-xl border border-[#D9D4C9] bg-white px-3 py-2 text-sm text-[#17252C] transition-colors focus-visible:outline-none focus-visible:border-[#17252C] focus-visible:ring-2 focus-visible:ring-[#17252C]/15 disabled:cursor-not-allowed disabled:bg-[#F5F3EE]",
      className
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";
