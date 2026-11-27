import React from "react";
import { cn } from "@/lib/utils";

interface GlowingCardProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * The site's card: a raised midnight surface with a hairline edge that takes
 * an azure light on hover. The name is historical (it used to animate a conic
 * glow) and stays because sections across the site import it.
 */
export function GlowingCard({ children, className }: GlowingCardProps) {
  return (
    <div
      className={cn(
        "poster-card group relative h-full rounded-[1.5rem]",
        className
      )}
    >
      <div className="relative h-full w-full overflow-hidden rounded-[1.5rem]">{children}</div>
    </div>
  );
}
