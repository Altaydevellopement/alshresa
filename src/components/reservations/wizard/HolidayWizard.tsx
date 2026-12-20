import { useEffect, useRef, useState, type ReactNode } from "react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Palmtree } from "lucide-react";
import { BookingWizard, StepPanel, WizardNav } from "./BookingWizard";

interface DateOption {
  date: Date;
  withoutMeal: boolean;
  earlyDropoff: boolean;
}

interface HolidayWizardProps {
  /** Libellé du parcours dans le récapitulatif (« Vacances scolaires », « Club Ado ») */
  activityLabel: string;
  periodSelector: ReactNode;
  childSelector: ReactNode;
  dateSelector: ReactNode;
  selectedPeriod: string;
  selectedChild: string;
  selectedDates: DateOption[];
  period?: { name: string; start_date: string; end_date: string } | null;
  childLabel?: string;
  /** Options repas / accueil du matin proposées sur ce parcours */
  showOptions?: boolean;
  /** Règle métier existante (minimum de jours) : renvoie false et ouvre le dialogue si non respectée */
  validateDates?: () => boolean | Promise<boolean>;
  onConfirm: () => void;
  isSubmitting: boolean;
  /** Passe à true après une réservation réussie */
  succeeded: boolean;
  datesHint?: ReactNode;
}

const STEPS = [
  { id: "period", label: "Période" },
  { id: "child", label: "Enfant" },
  { id: "dates", label: "Dates et options" },
];

/**
 * Présentation en 3 étapes des réservations de vacances / Club Ado (réservation
 * directement depuis le choix des dates, sans étape de vérification).
 * La période est choisie avant l'enfant car l'éligibilité (catégorie de classe,
 * règle CM2 de l'été) dépend de la période — comme dans le parcours d'origine.
 */
export const HolidayWizard = ({
  activityLabel, periodSelector, childSelector, dateSelector, selectedPeriod, selectedChild, selectedDates,
  period, childLabel, showOptions = true, onConfirm, isSubmitting, succeeded, datesHint,
}: HolidayWizardProps) => {
  // Période et enfant déjà connus (lien ou rechargement) : reprise directement au choix des dates
  const [step, setStep] = useState(() => (selectedPeriod && selectedChild ? 2 : selectedPeriod ? 1 : 0));
  const count = selectedDates.filter((d) => d.date instanceof Date && !isNaN(d.date.getTime())).length;

  // Cohérence : on ne peut pas rester sur une étape dont le prérequis a disparu
  useEffect(() => {
    if (!selectedPeriod && step > 0) setStep(0);
    else if (!selectedChild && step > 1) setStep(1);
  }, [selectedPeriod, selectedChild, step]);

  // Après une réservation réussie (dates vidées), retour au choix des dates
  useEffect(() => {
    if (succeeded) setStep(selectedPeriod && selectedChild ? 2 : 0);
  }, [succeeded, selectedPeriod, selectedChild]);

  // Passage à une autre période ou un autre enfant depuis le choix des dates
  // (« Réserver la période suivante » / « Réserver pour … ») : on remonte en haut
  // de l'assistant pour montrer la nouvelle sélection
  const rootRef = useRef<HTMLDivElement>(null);
  const previous = useRef({ period: selectedPeriod, child: selectedChild });
  useEffect(() => {
    const prev = previous.current;
    const changed = prev.period !== selectedPeriod || prev.child !== selectedChild;
    if (step === 2 && changed && prev.period && prev.child && selectedPeriod && selectedChild) {
      rootRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    }
    previous.current = { period: selectedPeriod, child: selectedChild };
  }, [selectedPeriod, selectedChild, step]);

  return (
    <div ref={rootRef} className="scroll-mt-20">
      <BookingWizard steps={STEPS} current={step} onStepChange={setStep}>
        <StepPanel active={step === 0} title="Choisissez la période" description="Seules les périodes ouvertes à la réservation sont proposées.">
          {periodSelector}
          <WizardNav onNext={() => setStep(1)} nextDisabled={!selectedPeriod} hint="Choisissez une période pour continuer." />
        </StepPanel>

        <StepPanel active={step === 1} title="Quel enfant inscrire ?" description="Les enfants proposés dépendent de la période choisie et de leur classe.">
          {childSelector}
          <WizardNav onBack={() => setStep(0)} onNext={() => setStep(2)} nextDisabled={!selectedChild} hint="Choisissez un enfant pour continuer." />
        </StepPanel>

        <StepPanel active={step === 2} title="Choisissez les journées" description={datesHint}>
          {period && (
            <div className="mb-4 flex items-start gap-3 rounded-xl bg-primary-subtle/60 px-3 py-2.5 text-sm">
              <Palmtree className="mt-0.5 h-4 w-4 shrink-0 text-primary-ink" aria-hidden="true" />
              <p className="min-w-0">
                <span className="font-semibold text-foreground">{period.name}</span>
                <span className="text-muted-foreground">
                  {" "}· du {format(new Date(period.start_date), "d MMMM", { locale: fr })} au {format(new Date(period.end_date), "d MMMM yyyy", { locale: fr })}
                </span>
                {childLabel && <span className="block text-muted-foreground">{activityLabel} · {childLabel}</span>}
              </p>
            </div>
          )}
          {dateSelector}
          <WizardNav
            onBack={() => setStep(1)}
            // onConfirm vérifie la règle des 3 jours (avec ses exceptions) puis réserve
            onNext={onConfirm}
            nextIcon={false}
            nextDisabled={count === 0 || !selectedChild || !selectedPeriod}
            loading={isSubmitting}
            nextLabel={isSubmitting ? "Réservation en cours…" : count > 1 ? `Réserver les ${count} journées` : "Réserver la journée"}
            hint="Sélectionnez au moins une journée."
          />
          <p className="sr-only" aria-live="polite">{isSubmitting ? "Réservation en cours" : ""}</p>
        </StepPanel>
      </BookingWizard>
    </div>
  );
};
