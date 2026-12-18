import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface MonoProps {
  children: ReactNode;
  className?: string;
  title?: string;
}

/** Every number in the UI sits in IBM Plex Mono with tabular figures. */
export function Mono({ children, className, title }: MonoProps) {
  return (
    <span title={title} className={cn("font-mono tabular-nums", className)}>
      {children}
    </span>
  );
}
