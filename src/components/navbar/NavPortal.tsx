"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const noopSubscribe = () => () => {};
export const useHasMounted = () =>
  useSyncExternalStore(noopSubscribe, () => true, () => false);

/**
 * Renders overlays (mobile menu, search) outside the navbar's stacking
 * context. The target is the site root, not <body>: the public theme's
 * colours and fonts are set on `.site-poster`, and an overlay mounted on the
 * body would fall back to the light defaults.
 */
export function NavPortal({ children }: { children: React.ReactNode }) {
  const mounted = useHasMounted();
  if (!mounted) return null;
  return createPortal(children, document.querySelector(".site-poster") ?? document.body);
}
