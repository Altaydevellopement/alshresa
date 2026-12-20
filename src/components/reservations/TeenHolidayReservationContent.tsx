
import { useState } from "react";
// src/components/reservations/TeenHolidayReservationContent.tsx
import { useHolidayReservation } from "@/hooks/useHolidayReservation";
import { ChildSelector } from "./ChildSelector";
import { PeriodSelector } from "./PeriodSelector";
import { HolidayDateSelector } from "./holiday/HolidayDateSelector";
import { SuccessReservationDialog } from "./SuccessReservationDialog";
import { NoSpotsDialog } from "./NoSpotsDialog";
import { MinimumDaysDialog } from "./dialogs/MinimumDaysDialog";
import { LoadingState } from "@/components/design";
import { HolidayWizard } from "./wizard/HolidayWizard";
import { useChildrenData } from "@/hooks/useChildrenData";
import { useCategoryFiltering } from "@/hooks/useCategoryFiltering";
import { useClosedPeriods } from "@/hooks/useClosedPeriods";
import { checkHolidayWeeks, fetchFullDays, openDaysOfWeek } from "@/utils/holidayMinimumDays";

// Import our hook dedicated to holiday reservations
import { useExistingHolidayReservations } from "@/hooks/useExistingHolidayReservations";
import { useNextBookingOffer } from "@/hooks/useNextBookingOffer";

export const TeenHolidayReservationContent = () => {
  const {
    selectedDates,
    selectedChild,
    selectedPeriod,
    setSelectedChild,
    setSelectedPeriod,
    holidayPeriods,
    holidayPeriodsLoading,
    holidayPeriodsError,
    refetchHolidayPeriods,
    handleDateToggle,
    handleOptionChange,
    handleSubmit,
    // REMOVED: isDateAlreadyReserved - no longer provided by useHolidayReservation
    setSelectedDates,
    showSuccessDialog,
    setShowSuccessDialog,
    isSubmitting,
    noSpotsDialog,
    setNoSpotsDialog,
    minimumDaysDialog,
    setMinimumDaysDialog
  } = useHolidayReservation();

  // Use the dedicated hook to get reservation data including isDateAlreadyReserved
  const {
    isDateAlreadyReserved,
    isLoading: loadingHolidayRes
  } = useExistingHolidayReservations(selectedChild || "");

  const { children: allChildren } = useChildrenData();
  const { filteredChildren } = useCategoryFiltering(
    allChildren,
    selectedPeriod,
    'adolescent'
  );

  const { getClosedDatesInRange } = useClosedPeriods();



  // Get excluded dates for the selected period to adjust minimum validation
  const periodForValidation = holidayPeriods?.find(p => p.id === selectedPeriod);
  const excludedDatesForPeriod = periodForValidation
    ? getClosedDatesInRange(periodForValidation.start_date, periodForValidation.end_date)
    : [];

  // Règle des 3 jours par semaine, avec exception quand moins de 3 journées
  // restent disponibles dans la semaine (journées complètes ou fériées)
  const [checkingDays, setCheckingDays] = useState(false);
  const validateDates = async () => {
    const period = holidayPeriods?.find((p) => p.id === selectedPeriod);
    const dates = selectedDates.map((d) => d.date).filter((d) => d instanceof Date && !isNaN(d.getTime()));
    if (!period || !selectedChildData || dates.length === 0) return false;
    setCheckingDays(true);
    try {
      const fullDays = await fetchFullDays(
        period.id, selectedChildData.school_class, dates, excludedDatesForPeriod, period.start_date, period.end_date,
      );
      const alreadyReserved = new Set<string>();
      for (const d of dates) {
        openDaysOfWeek(d, excludedDatesForPeriod, period.start_date, period.end_date).forEach((day) => {
          const [y, m, dd] = day.split("-").map(Number);
          if (isDateAlreadyReserved(new Date(y, m - 1, dd))) alreadyReserved.add(day);
        });
      }
      const ok = checkHolidayWeeks({
        selected: dates, excluded: excludedDatesForPeriod,
        periodStart: period.start_date, periodEnd: period.end_date, fullDays, alreadyReserved,
      });
      if (!ok) setMinimumDaysDialog({ isOpen: true });
      return ok;
    } finally {
      setCheckingDays(false);
    }
  };

  const onConfirm = async () => {
    if (isSubmitting || checkingDays) return;
    if (!(await validateDates())) return;
    handleSubmit();
  };

  // Fin de réservation : période suivante, puis enfant suivant après la dernière période
  const nextOffer = useNextBookingOffer({
    holidayPeriods, selectedPeriod, selectedChild,
    children: allChildren, teen: true, offerChildren: true,
    succeeded: showSuccessDialog,
    setSelectedPeriod, setSelectedChild,
    clearDates: () => setSelectedDates([]),
    closeDialog: () => setShowSuccessDialog(false),
  });

  const selectedChildData = filteredChildren?.find(child => child.id === selectedChild);
  const childLabel = selectedChildData
    ? `${selectedChildData.first_name} ${selectedChildData.last_name} (${selectedChildData.school_class})`
    : undefined;

  return (
    <>
      <HolidayWizard
        activityLabel="Club Ado"
        showOptions={false}
        periodSelector={
          <PeriodSelector
            variant="cards"
            selectedPeriod={selectedPeriod}
            setSelectedPeriod={setSelectedPeriod}
            holidayPeriods={holidayPeriods}
            filterTeenOnly={true}
            loading={holidayPeriodsLoading}
            error={holidayPeriodsError}
            onRetry={() => refetchHolidayPeriods()}
          />
        }
        childSelector={
          <ChildSelector
            variant="cards"
            selectedChild={selectedChild}
            setSelectedChild={setSelectedChild}
            children={filteredChildren}
            setSelectedDates={setSelectedDates}
          />
        }
        dateSelector={
          loadingHolidayRes ? (
            // Les réservations existantes doivent être connues avant d'afficher les dates
            <LoadingState rows={4} label="Chargement des réservations existantes…" />
          ) : selectedPeriod && selectedChild ? (
            <HolidayDateSelector
              selectedDates={selectedDates}
              handleDateToggle={handleDateToggle}
              handleOptionChange={handleOptionChange}
              isDateAlreadyReserved={isDateAlreadyReserved}
              periodId={selectedPeriod}
              selectedChild={selectedChild}
              setSelectedDates={setSelectedDates}
              isTeenPage={true}
            />
          ) : null
        }
        selectedPeriod={selectedPeriod}
        selectedChild={selectedChild}
        selectedDates={selectedDates}
        period={periodForValidation}
        childLabel={childLabel}
        onConfirm={onConfirm}
        isSubmitting={isSubmitting || checkingDays}
        succeeded={showSuccessDialog}
        datesHint="Sélectionnez au moins 3 jours par semaine (ou les journées restantes si moins de 3 sont libres). Les journées complètes proposent une inscription en liste d'attente."
      />

      <SuccessReservationDialog
        open={showSuccessDialog}
        onOpenChange={setShowSuccessDialog}
        nextOffer={nextOffer}
      />
      <NoSpotsDialog
        open={noSpotsDialog.isOpen}
        onOpenChange={open => setNoSpotsDialog({ ...noSpotsDialog, isOpen: open })}
        schoolClass={noSpotsDialog.schoolClass}
        date={noSpotsDialog.date}
      />
      <MinimumDaysDialog
        open={minimumDaysDialog.isOpen}
        onOpenChange={open => setMinimumDaysDialog({ isOpen: open })}
      />
    </>
  );
};
