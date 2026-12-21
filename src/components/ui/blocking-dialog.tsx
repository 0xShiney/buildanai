"use client";

import type { ComponentProps, ReactNode } from "react";
import { DialogContent } from "@/components/ui/dialog";
import { Mono } from "@/components/ui/mono";
import { cn } from "@/lib/utils";

type BlockingDialogContentProps = ComponentProps<typeof DialogContent> & {
  width?: "sm" | "md";
};

/**
 * Shared shell for dialogs that pause the game. No close button, no outside
 * or Escape dismissal: the player must pick one of the offered actions.
 */
export function BlockingDialogContent({
  className,
  children,
  width = "sm",
  ...props
}: BlockingDialogContentProps) {
  return (
    <DialogContent
      showCloseButton={false}
      onEscapeKeyDown={(event) => event.preventDefault()}
      onInteractOutside={(event) => event.preventDefault()}
      className={cn(
        "max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto rounded-lg border border-border bg-card p-0 ring-0",
        width === "md" ? "sm:max-w-[540px]" : "sm:max-w-[460px]",
        className,
      )}
      {...props}
    >
      {children}
    </DialogContent>
  );
}

/**
 * Shell for actionable inbox dialogs. The game keeps running, so the player
 * can close it at any time with the X, Escape, or a click outside.
 */
export function ActionDialogContent({
  className,
  children,
  width = "sm",
  ...props
}: BlockingDialogContentProps) {
  return (
    <DialogContent
      showCloseButton
      className={cn(
        "max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto rounded-lg border border-border bg-card p-0 ring-0",
        width === "md" ? "sm:max-w-[540px]" : "sm:max-w-[460px]",
        className,
      )}
      {...props}
    >
      {children}
    </DialogContent>
  );
}

export function DialogEyebrow({
  children,
  tone = "primary",
}: {
  children: ReactNode;
  tone?: "primary" | "danger";
}) {
  return (
    <p
      className={cn(
        "text-[10px] font-semibold uppercase tracking-[0.14em]",
        tone === "danger" ? "text-red-400" : "text-primary",
      )}
    >
      {children}
    </p>
  );
}

/** Small labelled stat cell used in dialogs. */
export function StatCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-md border border-border bg-background p-3">
      <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <Mono className="mt-1 block truncate text-sm font-semibold sm:text-base">
        {value}
      </Mono>
    </div>
  );
}

