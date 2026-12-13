import { useEffect, useState } from "react"
import { CheckCircle2, UserPlus } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { AddChildForm, type SavedChild } from "../AddChildForm"

interface AddChildDialogProps {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  /** Appelé quand la famille a terminé (au moins un enfant ajouté) */
  onSuccess: () => void
}

/**
 * Ajout d'enfants en série : après chaque enfant, une confirmation propose
 * « Ajouter un autre enfant » ou « Terminer ».
 */
export function AddChildDialog({ isOpen, onOpenChange, onSuccess }: AddChildDialogProps) {
  const [added, setAdded] = useState<SavedChild[]>([])
  const [step, setStep] = useState<"form" | "done">("form")
  const [formKey, setFormKey] = useState(0)

  // Nouvelle ouverture : on repart d'un formulaire vide
  useEffect(() => {
    if (isOpen) {
      setAdded([])
      setStep("form")
      setFormKey((k) => k + 1)
    }
  }, [isOpen])

  const finish = () => {
    if (added.length > 0) onSuccess()
    else onOpenChange(false)
  }

  const last = added[added.length - 1]

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        // Fermer après un ajout revient à « Terminer » (la liste est rafraîchie)
        if (!open && added.length > 0) onSuccess()
        else onOpenChange(open)
      }}
    >
      <DialogContent>
        {step === "form" ? (
          <>
            <DialogHeader>
              <DialogTitle>{added.length > 0 ? "Ajouter un autre enfant" : "Ajouter un enfant"}</DialogTitle>
            </DialogHeader>
            <AddChildForm
              key={formKey}
              silent
              defaultLastName={last?.last_name ?? ""}
              onSuccess={(child) => {
                if (child) setAdded((list) => [...list, child])
                setStep("done")
              }}
            />
          </>
        ) : (
          <>
            <DialogHeader className="items-center text-center sm:text-center">
              <span className="mb-1 flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success" aria-hidden="true">
                <CheckCircle2 className="h-6 w-6" />
              </span>
              <DialogTitle>{last ? `${last.first_name} a bien été enregistré(e)` : "Enfant enregistré"}</DialogTitle>
              <DialogDescription>
                {last ? `${last.first_name} ${last.last_name} — classe ${last.school_class}. ` : ""}
                Voulez-vous ajouter un autre enfant ?
              </DialogDescription>
            </DialogHeader>

            {added.length > 1 && (
              <div className="rounded-lg border border-border bg-surface/60 px-3 py-2 text-[13px]">
                <p className="mb-1 font-semibold text-foreground">Enfants ajoutés ({added.length})</p>
                <ul className="space-y-0.5 text-foreground-secondary">
                  {added.map((c, i) => (
                    <li key={i}>{c.first_name} {c.last_name} · {c.school_class}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setFormKey((k) => k + 1)
                  setStep("form")
                }}
              >
                <UserPlus aria-hidden="true" />
                Ajouter un autre enfant
              </Button>
              <Button onClick={finish}>Terminer</Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
