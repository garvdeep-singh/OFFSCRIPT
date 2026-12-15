"use client";

import * as React from "react";
import { cn, getInitials } from "@/lib/utils";

export interface AvatarProps {
  src?: string | null;
  name: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

const sizeMap = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-base",
  xl: "h-20 w-20 text-xl",
};

export function Avatar({ src, name, size = "md", className }: AvatarProps) {
  const [imgFailed, setImgFailed] = React.useState(false);

  if (src && !imgFailed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        onError={() => setImgFailed(true)}
        className={cn(
          "rounded-full object-cover border border-[#E3DFD6] bg-[#ECE9E1] shrink-0",
          sizeMap[size],
          className
        )}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={cn(
        "rounded-full flex items-center justify-center font-display font-semibold bg-[#DAD3E8] text-[#17252C] border border-[#CBC2DE] shrink-0 select-none",
        sizeMap[size],
        className
      )}
    >
      {getInitials(name)}
    </div>
  );
}
