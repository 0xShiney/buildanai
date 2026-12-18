"use client";

import {
  Atom,
  Brain,
  Circuitry,
  Cpu,
  Cube,
  Flask,
  Graph,
  HardDrives,
  Lightning,
  Planet,
  Robot,
  Rocket,
  type Icon,
} from "@phosphor-icons/react";
import type { ShapeId } from "@/game";
import { cn } from "@/lib/utils";

export const LOGO_ICON_COMPONENTS: Readonly<Record<string, Icon>> = {
  cpu: Cpu,
  brain: Brain,
  robot: Robot,
  rocket: Rocket,
  atom: Atom,
  circuitry: Circuitry,
  hardDrives: HardDrives,
  lightning: Lightning,
  graph: Graph,
  cube: Cube,
  planet: Planet,
  flask: Flask,
};

export function getLogoIcon(id: string): Icon {
  return LOGO_ICON_COMPONENTS[id] ?? Cpu;
}

const HEX_CLIP = "polygon(25% 4%, 75% 4%, 100% 50%, 75% 96%, 25% 96%, 0% 50%)";

interface BrandLogoProps {
  shape: ShapeId;
  icon: string;
  color: string;
  size?: number;
  className?: string;
}

/** Flat brand mark: selected shape filled with the accent color and a dark icon. */
export function BrandLogo({
  shape,
  icon,
  color,
  size = 40,
  className,
}: BrandLogoProps) {
  const IconComponent = LOGO_ICON_COMPONENTS[icon] ?? Cpu;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center text-[#09090b]",
        className,
      )}
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        borderRadius:
          shape === "circle" ? "9999px" : shape === "square" ? size * 0.2 : 0,
        clipPath: shape === "hexagon" ? HEX_CLIP : undefined,
      }}
    >
      <IconComponent size={Math.round(size * 0.5)} weight="fill" />
    </span>
  );
}
