import { useState } from "react"
import { Baby, Info, Pencil, Trash2, UserPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { EmptyState, InitialsAvatar } from "@/components/design"
import { Child } from "@/types/profile"
import { useChildManagement } from "@/hooks/useChildManagement"
import { AddChildDialog } from "./dialogs/AddChildDialog"
import { EditChildDialog } from "./dialogs/EditChildDialog"
import { DeleteChildDialog } from "./dialogs/DeleteChildDialog"

interface ChildrenListProps {
  children: Child[]
  /** Affiche l'en-tête de section (titre + bouton) */
  showHeader?: boolean
}

/** Catégorie scolaire affichée en badge (affichage seulement, aucune règle métier) */
const schoolCategory = (cls?: string | null) => {
  const c = (cls ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase()
  if (["PS", "MS", "GS"].includes(c)) return "Maternelle"
  if (["CP", "CE1", "CE2", "CM1", "CM2"].includes(c)) return "Primaire"
  if (["6EME", "5EME", "4EME", "3EME"].includes(c)) return "Collège"
  return null
}

/** Fiches enfants de la famille, avec ajout / modification / suppression. */
export function ChildrenList({ children, showHeader = true }: ChildrenListProps) {
  const [showAddDialog, setShowAddDialog] = useState(false)

  const {
    editingChild,
    setEditingChild,
    deletingChild,
    setDeletingChild,
    isDeleting,
    isChecking,
    handleEditClick,
    handleSuccessfulEdit,
    handleDeleteChild,
  } = useChildManagement()

  const addButton = (
    <Button onClick={() => setShowAddDialog(true)}>
      <UserPlus aria-hidden="true" />
      Ajouter un enfant
    </Button>
  )

  return (
    <div className="space-y-3">
      {showHeader && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Enfants enregistrés</h2>
          {addButton}
        </div>
      )}

      <Alert variant="info">
        <Info className="h-4 w-4" />
        <AlertDescription>
          Pour vos enfants en petite section, seules les vacances d'été sont réservables en ligne.
        </AlertDescription>
      </Alert>

      {children.length === 0 ? (
        <Card>
          <EmptyState
            icon={Baby}
            title="Aucun enfant enregistré"
            description="Ajoutez vos enfants pour pouvoir réserver des journées d'accueil."
            action={addButton}
          />
        </Card>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          {children.map((child) => {
            const category = schoolCategory(child.school_class)
            return (
              <li key={child.id} className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-hover/60 sm:px-4">
                <InitialsAvatar name={`${child.first_name} ${child.last_name}`} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {child.first_name} <span className="font-medium text-foreground-secondary">{child.last_name}</span>
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <span>Classe : <span className="font-semibold text-foreground">{child.school_class}</span></span>
                    {category && (
                      <span className="rounded-md bg-primary-subtle px-1.5 py-px text-[11px] font-medium text-primary-ink">{category}</span>
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="px-2.5"
                    onClick={() => handleEditClick(child)}
                    disabled={isChecking}
                    aria-label={`Modifier la fiche de ${child.first_name}`}
                  >
                    <Pencil aria-hidden="true" />
                    <span className="hidden sm:inline">Modifier</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="px-2.5 text-destructive hover:bg-destructive-soft hover:text-destructive"
                    onClick={() => setDeletingChild(child)}
                    aria-label={`Supprimer la fiche de ${child.first_name}`}
                  >
                    <Trash2 aria-hidden="true" />
                    <span className="hidden sm:inline">Supprimer</span>
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <AddChildDialog isOpen={showAddDialog} onOpenChange={setShowAddDialog} onSuccess={() => setShowAddDialog(false)} />
      <EditChildDialog child={editingChild} onOpenChange={setEditingChild} onSuccess={handleSuccessfulEdit} />
      <DeleteChildDialog child={deletingChild} onOpenChange={setDeletingChild} onDelete={handleDeleteChild} isDeleting={isDeleting} />
    </div>
  )
}
