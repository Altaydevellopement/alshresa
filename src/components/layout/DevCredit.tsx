import { cn } from "@/lib/utils";

export const DEV_EMAIL = "altaydeveloppement@gmail.com";

/** Mention du développeur, affichée en bas de chaque page. */
export const DevCredit = ({ className }: { className?: string }) => (
  <p className={cn("px-4 py-3 text-center text-xs text-muted-foreground", className)}>
    Application développée par Ali Kayrak ·{" "}
    <a href={`mailto:${DEV_EMAIL}`} className="break-all underline-offset-2 hover:text-foreground hover:underline">
      {DEV_EMAIL}
    </a>
  </p>
);
