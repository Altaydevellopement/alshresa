
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import { HolidayPeriodProvider } from "./HolidayPeriodContext";
import { useHolidayClassification } from "./hooks/useHolidayClassification";
import { TeenClassDateSelector } from "./TeenClassDateSelector";
import { WorkdayDateSelector } from "./WorkdayDateSelector";
import { EmptyHolidayState } from "./EmptyHolidayState";
import { useSchoolClassUtils } from "@/hooks/useSchoolClassUtils";
import { ErrorState, LoadingState } from "@/components/design";

interface DateOption {
  date: Date;
  withoutMeal: boolean;
  earlyDropoff: boolean;
}

interface HolidayDateSelectorProps {
  selectedDates: DateOption[];
  handleDateToggle: (date: Date) => void;
  handleOptionChange: (date: Date, option: 'withoutMeal' | 'earlyDropoff', value: boolean) => void;
  isDateAlreadyReserved: (date: Date) => boolean;
  periodId: string;
  selectedChild: string;
  setSelectedDates: (dates: DateOption[]) => void;
  /** true quand on est dans la page Club Ado */
  isTeenPage: boolean;
}

export const HolidayDateSelector = ({
  selectedDates,
  handleDateToggle,
  handleOptionChange,
  isDateAlreadyReserved,
  periodId,
  selectedChild,
  setSelectedDates,
  isTeenPage
}: HolidayDateSelectorProps) => {
  const [isCM2SummerPeriod, setIsCM2SummerPeriod] = useState(false);
  
  const {
    data: holidayPeriod,
    isLoading: isPeriodLoading,
    isError: isPeriodError,
    refetch: refetchPeriod,
  } = useQuery({
    queryKey: ["holiday_period", periodId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("available_holiday_periods")
        .select("*")
        .eq("id", periodId)
        .single();
      
      if (error) throw error;
      return data;
    },
    enabled: !!periodId
  });

  // Récupérer les informations de l'enfant, y compris la classe
  const {
    data: childInfo,
    isLoading: isChildInfoLoading,
    isError: isChildInfoError,
    error: childInfoError,
    refetch: refetchChildInfo,
  } = useQuery({
    queryKey: ["child", selectedChild],
    queryFn: async () => {
      if (!selectedChild) return null;
      console.log("Récupération des informations de l'enfant pour:", selectedChild);
      
      const { data, error } = await supabase
        .from("children")
        .select("school_class, first_name")
        .eq("id", selectedChild)
        .single();
      
      if (error) {
        console.error("Erreur lors de la récupération des informations de l'enfant:", error);
        throw error;
      }
      
      if (!data?.school_class) {
        console.error("La classe scolaire est manquante pour l'enfant:", selectedChild);
        throw new Error("La classe scolaire est manquante");
      }
      
      console.log("Informations de l'enfant récupérées:", data);
      return data;
    },
    enabled: Boolean(selectedChild)
  });

  // Import our utility hook for teen class detection
  const { isTeenClassSync } = useSchoolClassUtils();

  // Vérifier si la période est une période d'été spéciale pour les CM2
  useEffect(() => {
    const checkSummerPeriod = async () => {
      if (!periodId || !childInfo) return;
      console.log("Checking summer period for period:", periodId, "and class:", childInfo.school_class);

      if (childInfo.school_class === "CM2") {
        try {
          const { data } = await supabase
            .from("available_holiday_periods")
            .select("name")
            .eq("id", periodId)
            .single();
          
          console.log("Period info:", data);
          
          if (data && ["ETE-01", "ETE-02", "ETE-03", "ETE-04"].includes(data.name)) {
            console.log("Is summer period:", true);
            setIsCM2SummerPeriod(true);
          } else {
            console.log("Is NOT summer period");
            setIsCM2SummerPeriod(false);
          }
        } catch (error) {
          console.error("Erreur lors de la vérification de la période d'été:", error);
          setIsCM2SummerPeriod(false);
        }
      } else {
        setIsCM2SummerPeriod(false);
      }
    };
    
    checkSummerPeriod();
  }, [periodId, childInfo]);

  // Using the synchronous version of isTeenClass
  const isTeenClassValue = childInfo ? isTeenClassSync(childInfo.school_class, periodId) : false;

  // Effet pour réinitialiser les dates lors du changement d'enfant ou de période
  useEffect(() => {
    if (!selectedChild || !periodId) return;

    // Réinitialiser uniquement lors d'un vrai changement d'enfant/période
    console.log("Réinitialisation des dates sélectionnées pour enfant:", selectedChild, "période:", periodId);
    setSelectedDates([]);
  }, [selectedChild, periodId, setSelectedDates]);

  if (!periodId || !selectedChild) {
    return (
      <EmptyHolidayState 
        message="Sélection requise"
        subtitle="Veuillez sélectionner une période et un enfant."
      />
    );
  }

  // Erreur réseau ou de session : message explicite, la sélection est conservée
  const missingClass = (childInfoError as Error | null)?.message === "La classe scolaire est manquante";
  if (isPeriodError || (isChildInfoError && !missingClass)) {
    return (
      <ErrorState
        title="Impossible de charger les journées"
        description="La connexion au serveur a échoué. Votre période et votre enfant restent sélectionnés : réessayez dans un instant."
        onRetry={() => {
          if (isPeriodError) refetchPeriod();
          if (isChildInfoError) refetchChildInfo();
        }}
      />
    );
  }

  if (isPeriodLoading || isChildInfoLoading) {
    return <LoadingState rows={4} label="Chargement des journées…" />;
  }

  if (!holidayPeriod) {
    return (
      <EmptyHolidayState 
        message="Période indisponible"
        subtitle="Cette période n'est plus ouverte à la réservation. Choisissez-en une autre."
      />
    );
  }

  if (!childInfo || isChildInfoError || !childInfo.school_class) {
    return (
      <EmptyHolidayState 
        message="Information manquante"
        subtitle="La classe de l'enfant n'est pas définie. Veuillez contacter l'administration."
      />
    );
  }

  // Déterminer si nous devons afficher le sélecteur pour adolescents
  const shouldUseTeenSelector = isTeenPage && (isTeenClassValue || isCM2SummerPeriod);
  console.log("HolidayDateSelector - shouldUseTeenSelector:", shouldUseTeenSelector);

  return (
    <HolidayPeriodProvider 
      holidayPeriod={holidayPeriod} 
      childInfo={childInfo} 
      isTeenClass={isTeenClassValue || isCM2SummerPeriod}
      childId={selectedChild}
      childName={childInfo.first_name}
    >
      {shouldUseTeenSelector ? (
        <TeenClassDateSelector
          selectedDates={selectedDates}
          isDateAlreadyReserved={isDateAlreadyReserved}
          handleOptionChange={handleOptionChange}
          handleDateToggle={handleDateToggle}
          periodId={periodId}
        />
      ) : (
        <WorkdayDateSelector
          selectedDates={selectedDates}
          handleDateToggle={handleDateToggle}
          handleOptionChange={handleOptionChange}
          isDateAlreadyReserved={isDateAlreadyReserved}
          periodId={periodId}
        />
      )}
    </HolidayPeriodProvider>
  );
};
