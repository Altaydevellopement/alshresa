import { useEffect, useRef, useState } from "react";
import { Info, UserRound } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useReservations } from "@/hooks/useReservations";
import { useChildrenData } from "@/hooks/useChildrenData";
import { LoadingState } from "@/components/design";
import { ChildSelector } from "./ChildSelector";
import { WednesdayDateSelector } from "./WednesdayDateSelector";
import { SuccessReservationDialog } from "./SuccessReservationDialog";
import { BookingWizard, StepPanel, WizardNav } from "./wizard/BookingWizard";
import type { NextBookingOffer } from "@/hooks/useNextBookingOffer";

const STEPS = [
  { id: "child", label: "Enfant" },
  { id: "dates", label: "Mercredis" },
];

/**
 * Réservation des mercredis — 2 étapes : l'enfant, puis les mercredis (réservation directe).
 * Toute la logique (places, doublons, envoi via book_wednesday, liste d'attente)
 * reste dans useReservations / useWednesdayReservationSubmission.
 */
export const WednesdayReservationContent = () => {
  const {
    selectedDates,
    setSelectedDates,
    selectedChild,
    setSelectedChild,
    handleDateToggle,
    handleOptionChange,
    handleSubmit,
    isDateReservedForChild,
    showSuccessDialog,
    setShowSuccessDialog,
    isSubmitting,
    excludedFullDates,
  } = useReservations();
  const { wednesdayEligibleChildren, isLoading } = useChildrenData();
  const [step, setStep] = useState(0);

  // Après une réservation réussie, le formulaire est réinitialisé : retour à l'étape 1
  useEffect(() => {
    if (showSuccessDialog) setStep(0);
  }, [showSuccessDialog]);

  // Sans enfant sélectionné, on ne peut pas rester sur les étapes suivantes
  useEffect(() => {
    if (!selectedChild && step > 0) setStep(0);
  }, [selectedChild, step]);

  // Enfant suivant proposé après une réservation (2e, 3e… enfant de la famille).
  // Le formulaire est vidé après l'envoi : on garde le dernier enfant choisi.
  const lastChild = useRef<string | null>(null);
  useEffect(() => {
    if (selectedChild) lastChild.current = selectedChild;
  }, [selectedChild]);
  // Enfants déjà réservés pendant cette visite : on ne les repropose pas
  const [bookedChildren, setBookedChildren] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    const id = lastChild.current;
    if (showSuccessDialog && id) setBookedChildren((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
  }, [showSuccessDialog]);

  const nextOffer = ((): NextBookingOffer | null => {
    const current = lastChild.current;
    if (!showSuccessDialog || !current || !wednesdayEligibleChildren?.length) return null;
    // Même ordre que le choix de l'enfant (nom de famille)
    const sorted = [...wednesdayEligibleChildren].sort((a, b) => a.last_name.localeCompare(b.last_name, "fr", { sensitivity: "base" }));
    const start = sorted.findIndex((c) => c.id === current);
    if (start < 0) return null;
    for (let k = 1; k < sorted.length; k++) {
      const next = sorted[(start + k) % sorted.length];
      if (bookedChildren.has(next.id)) continue;
      return {
        kind: "child",
        title: `Enfant suivant : ${next.first_name} ${next.last_name}`,
        detail: `${next.school_class} · choisissez ses mercredis`,
        actionLabel: `Réserver pour ${next.first_name}`,
        onAction: () => {
          setShowSuccessDialog(false);
          setSelectedDates([]);
          setSelectedChild(next.id);
          setStep(1);
        },
      };
    }
    return null;
  })();

  if (isLoading) return <LoadingState rows={4} label="Chargement de vos enfants…" />;

  const child = wednesdayEligibleChildren?.find((c) => c.id === selectedChild);
  const count = selectedDates.length;

  return (
    <>
      <BookingWizard steps={STEPS} current={step} onStepChange={setStep}>
        <StepPanel active={step === 0} title="Quel enfant inscrire ?" description="Seuls les enfants accueillis le mercredi (maternelle et élémentaire) sont proposés.">
          <ChildSelector
            variant="cards"
            selectedChild={selectedChild}
            setSelectedChild={setSelectedChild}
            children={wednesdayEligibleChildren}
            setSelectedDates={setSelectedDates}
          />
          <Alert variant="info" className="mt-4">
            <Info className="h-4 w-4" />
            <AlertDescription>Pour les enfants en petite section, merci de contacter l'accueil.</AlertDescription>
          </Alert>
          <WizardNav onNext={() => setStep(1)} nextDisabled={!selectedChild} hint="Choisissez un enfant pour continuer." />
        </StepPanel>

        <StepPanel
          active={step === 1}
          title="Choisissez les mercredis"
          description="Vous pouvez sélectionner plusieurs mercredis à la fois, puis préciser les options pour chacun."
        >
          {child && (
            <div className="mb-4 flex items-center gap-3 rounded-xl bg-primary-subtle/60 px-3 py-2.5 text-sm">
              <UserRound className="h-4 w-4 shrink-0 text-primary-ink" aria-hidden="true" />
              <p className="min-w-0">
                <span className="font-semibold text-foreground">{child.first_name} {child.last_name}</span>
                <span className="text-muted-foreground"> · {child.school_class}</span>
              </p>
            </div>
          )}
          <WednesdayDateSelector
            selectedDates={selectedDates}
            handleDateToggle={handleDateToggle}
            handleOptionChange={handleOptionChange}
            isDateAlreadyReserved={(date) => isDateReservedForChild(selectedChild, date)}
            selectedChild={selectedChild}
          />
          <WizardNav
            onBack={() => setStep(0)}
            onNext={handleSubmit}
            nextIcon={false}
            nextDisabled={!selectedChild || count === 0}
            loading={isSubmitting}
            nextLabel={isSubmitting ? "Réservation en cours…" : count > 1 ? `Réserver les ${count} mercredis` : "Réserver le mercredi"}
            hint="Sélectionnez au moins un mercredi."
          />
          <p className="sr-only" aria-live="polite">{isSubmitting ? "Réservation en cours" : ""}</p>
        </StepPanel>
      </BookingWizard>

      <SuccessReservationDialog
        open={showSuccessDialog}
        onOpenChange={setShowSuccessDialog}
        excludedFullDates={excludedFullDates}
        nextOffer={nextOffer}
      />
    </>
  );
};
