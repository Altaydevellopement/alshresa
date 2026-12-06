import { memo } from "react";
import {
  ILLUSTRATED_ICONS,
  ILLUSTRATED_ICON_SIZES,
  type IllustratedIconName,
  type IllustratedIconSize,
} from "@/assets/icons";
import { cn } from "@/lib/utils";

interface IllustratedIconProps {
  name: IllustratedIconName;
  size?: IllustratedIconSize;
  /** Texte alternatif. Sans libellé, le pictogramme est décoratif (masqué aux lecteurs d'écran). */
  label?: string;
  className?: string;
}

/**
 * Pictogramme multicolore de la bibliothèque Joyful Family (src/assets/icons).
 * Les SVG sont des fichiers du dépôt, inclus dans le code au moment du build :
 * aucun appel réseau, aucun service externe.
 */
export const IllustratedIcon = memo(({ name, size = "sm", label, className }: IllustratedIconProps) => {
  const px = typeof size === "number" ? size : ILLUSTRATED_ICON_SIZES[size];
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("inline-flex shrink-0 select-none [&>svg]:block [&>svg]:h-full [&>svg]:w-full", className)}
      style={{ width: px, height: px }}
      // Contenu statique issu des fichiers SVG du dépôt (jamais de données utilisateur)
      dangerouslySetInnerHTML={{ __html: ILLUSTRATED_ICONS[name] }}
    />
  );
});
IllustratedIcon.displayName = "IllustratedIcon";

export type { IllustratedIconName, IllustratedIconSize };
