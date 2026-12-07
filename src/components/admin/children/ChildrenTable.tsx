import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pencil, Trash2 } from "lucide-react";
import { Child } from "@/types/profile";
import { useChildReservations } from "@/hooks/useChildReservations";
import { InitialsAvatar } from "@/components/design";
import { getGroupName } from "@/utils/schoolClassUtils";
import { cn } from "@/lib/utils";

interface ChildWithProfile extends Child {
  profile?: {
    first_name: string | null;
    last_name: string | null;
  };
}

interface ChildrenTableProps {
  children: ChildWithProfile[];
  isLoading?: boolean;
  onEdit?: (child: Child) => void;
  onDelete?: (child: Child) => void;
}

/** Couleur de la classe selon le groupe (mêmes couleurs que les activités) */
const GROUP_CHIP: Record<string, string> = {
  maternelle: "bg-sun-soft text-sun-ink",
  primaire: "bg-azure-soft text-azure-ink",
  adolescent: "bg-mint-soft text-mint-ink",
};

/** Bouton d'action de ligne : 28 px, icône Lucide, infobulle native. */
const RowAction = ({
  label, onClick, disabled, danger, children,
}: { label: string; onClick?: () => void; disabled?: boolean; danger?: boolean; children: ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={label}
    aria-label={label}
    className={cn(
      "inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-foreground-secondary transition-colors md:h-7 md:w-7",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40",
      danger ? "enabled:hover:border-destructive/40 enabled:hover:bg-destructive-soft enabled:hover:text-destructive" : "enabled:hover:border-primary-light enabled:hover:bg-primary-subtle enabled:hover:text-foreground",
    )}
  >
    {children}
  </button>
);

const ChildRow = ({ 
  child, 
  onEdit, 
  onDelete 
}: { 
  child: ChildWithProfile; 
  onEdit?: (child: Child) => void;
  onDelete?: (child: Child) => void;
}) => {
  const { hasReservations, isLoading: checkingReservations } = useChildReservations(child.id);
  const parent = child.profile ? `${child.profile.first_name || ''} ${child.profile.last_name || ''}`.trim() : "";
  const locked = hasReservations || checkingReservations;

  return (
    <TableRow key={child.id}>
      <TableCell>
        <span className="flex items-center gap-2">
          <InitialsAvatar name={`${child.first_name} ${child.last_name}`} className="h-6 w-6 text-[10px] ring-0" />
          <span className="font-semibold text-foreground">{child.last_name}</span>
        </span>
      </TableCell>
      <TableCell>{child.first_name}</TableCell>
      <TableCell>
        <span className={cn("inline-block rounded-sm px-1.5 py-px text-[11px] font-semibold", GROUP_CHIP[getGroupName(child.school_class)] ?? "bg-surface text-foreground-secondary")}>
          {child.school_class}
        </span>
      </TableCell>
      <TableCell className="text-foreground-secondary">{parent || <span className="text-muted-foreground">Non renseigné</span>}</TableCell>
      <TableCell>
        <div className="flex justify-end gap-1">
          <RowAction
            label={hasReservations ? "Impossible de modifier : l'enfant a des réservations actives" : "Modifier"}
            onClick={() => onEdit?.(child)}
            disabled={locked}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          </RowAction>
          <RowAction
            label={hasReservations ? "Impossible de supprimer : l'enfant a des réservations actives" : "Supprimer"}
            onClick={() => onDelete?.(child)}
            disabled={locked}
            danger
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </RowAction>
        </div>
      </TableCell>
    </TableRow>
  );
};

export const ChildrenTable = ({ 
  children, 
  onEdit,
  onDelete
}: ChildrenTableProps) => {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Nom</TableHead>
          <TableHead>Prénom</TableHead>
          <TableHead className="w-24">Classe</TableHead>
          <TableHead>Parent</TableHead>
          <TableHead className="w-24 text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {children.length === 0 ? (
          <TableRow>
            <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
              Aucun enfant trouvé
            </TableCell>
          </TableRow>
        ) : (
          children.map((child) => (
            <ChildRow
              key={child.id}
              child={child}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))
        )}
      </TableBody>
    </Table>
  );
};
