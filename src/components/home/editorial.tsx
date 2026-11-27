import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Small shared pieces of the public pages: the label that sits above
 * headings (the hero's coral rule and small capitals), the tag chip, and the
 * heading row with an optional action on the right. Plain components, so
 * server and client sections can both use them.
 */

export function Eyebrow({
  children,
  className,
}: {
  children: ReactNode;
  /** Kept for callers written for the light theme; both tones are the same now. */
  tone?: "light" | "dark";
  className?: string;
}) {
  return (
    <span className={cn("type-caps inline-flex items-center gap-3 text-[11px] text-coral", className)}>
      <span aria-hidden="true" className="h-px w-8 bg-current opacity-70" />
      {children}
    </span>
  );
}

export function Tag({
  children,
  tone = "light",
  className,
}: {
  children: ReactNode;
  tone?: "light" | "muted" | "dark";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3.5 py-[7px] text-[13px] font-medium leading-none",
        tone === "light" && "border border-white/15 bg-white/[0.04] text-foreground",
        tone === "muted" && "bg-white/[0.08] text-foreground",
        tone === "dark" && "border border-white/15 bg-white/[0.06] text-white",
        className
      )}
    >
      {children}
    </span>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  align = "left",
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  align?: "left" | "center";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-8",
        align === "left" && action ? "md:flex-row md:items-end md:justify-between" : "",
        className
      )}
    >
      <div className={cn("max-w-[640px]", align === "center" && "mx-auto text-center")}>
        {eyebrow && <Eyebrow className="mb-7">{eyebrow}</Eyebrow>}
        <h2 className="text-[46px] sm:text-6xl md:text-[72px]">{title}</h2>
        {description && (
          <p
            className={cn(
              "mt-5 max-w-xl text-[17px] leading-relaxed text-muted-foreground",
              align === "center" && "mx-auto"
            )}
          >
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0 md:pb-2">{action}</div>}
    </div>
  );
}
