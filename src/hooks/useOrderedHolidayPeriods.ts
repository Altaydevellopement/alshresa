import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Tables } from "@/integrations/supabase/types";

type HolidayPeriod = Tables<"available_holiday_periods">;

/** Tri d'affichage : été dans l'ordre ETE-01, ETE-02…, puis les autres périodes par date. */
export const sortHolidayPeriods = (periods: HolidayPeriod[]): HolidayPeriod[] =>
  [...periods].sort((a, b) => {
    const aMatch = a.name?.match(/^(ETE)-(\d+)$/);
    const bMatch = b.name?.match(/^(ETE)-(\d+)$/);
    if (aMatch && bMatch) return parseInt(aMatch[2]) - parseInt(bMatch[2]);
    if (aMatch) return -1;
    if (bMatch) return 1;
    return new Date(a.start_date).getTime() - new Date(b.start_date).getTime();
  });

/**
 * Périodes proposées à la réservation, dans l'ordre où elles sont affichées.
 * Club Ado (filterTeenOnly) : périodes avec un mapping adolescent, périodes
 * sans aucun mapping et début d'été (ETE-01 à ETE-07), ETE-08 exclue.
 * Partagé par le choix de la période et le bouton « période suivante ».
 */
export const useOrderedHolidayPeriods = (
  holidayPeriods: HolidayPeriod[] | null | undefined,
  filterTeenOnly = false,
) => {
  // Récupérer les mappings de classes pour filtrer les périodes
  const { data: classMappings, isLoading, isError, refetch } = useQuery({
    queryKey: ["class_mappings_teen"],
    queryFn: async () => {
      if (!filterTeenOnly) return null;

      // Récupérer TOUS les mappings (catégorie incluse) pour mieux déterminer
      // les périodes sans aucun mapping (à inclure par défaut)
      const { data, error } = await supabase
        .from("holiday_period_class_mappings")
        .select("holiday_period_id, category");

      if (error) {
        console.error("Erreur lors de la récupération des mappings:", error);
        throw error;
      }

      return data;
    },
    enabled: filterTeenOnly,
    staleTime: 5 * 60 * 1000, // Cache pour 5 minutes
  });

  const periods = useMemo(() => {
    if (!holidayPeriods) return holidayPeriods;
    if (!filterTeenOnly || !classMappings) return sortHolidayPeriods(holidayPeriods);

    // Extraire les IDs mappés comme adolescents et l'ensemble de tous les IDs mappés
    const teenPeriodIds = new Set(
      classMappings.filter((m) => m.category === "adolescent").map((m) => m.holiday_period_id),
    );
    const allMappedPeriodIds = new Set(classMappings.map((m) => m.holiday_period_id));

    // Règles spécifiques été
    const includedSummerPeriods = ["ETE-01", "ETE-02", "ETE-03", "ETE-04", "ETE-05", "ETE-06", "ETE-07"];
    const excludedSummerPeriods = ["ETE-08"];
    const isExcludedSummer = (p: HolidayPeriod) => !!p.name && excludedSummerPeriods.includes(p.name);

    // Périodes d'été à toujours inclure (début d'été)
    const summerPeriods = holidayPeriods.filter((p) => p.name && includedSummerPeriods.includes(p.name));
    // Périodes avec mapping adolescent explicite (hors été exclu)
    const periodsWithTeenMapping = holidayPeriods.filter((p) => teenPeriodIds.has(p.id) && !isExcludedSummer(p));
    // Périodes sans aucun mapping (incluses par défaut pour éviter d'en masquer par erreur)
    const periodsWithoutMappings = holidayPeriods.filter((p) => !allMappedPeriodIds.has(p.id) && !isExcludedSummer(p));

    // Combiner et dédupliquer
    const unique = [
      ...new Map(
        [...periodsWithTeenMapping, ...periodsWithoutMappings, ...summerPeriods].map((item) => [item.id, item]),
      ).values(),
    ];
    return sortHolidayPeriods(unique);
  }, [holidayPeriods, classMappings, filterTeenOnly]);

  return {
    periods,
    isLoading: filterTeenOnly && isLoading,
    isError: filterTeenOnly && isError,
    refetch,
  };
};

/**
 * Période qui suit `selectedPeriod` dans la liste proposée à la réservation
 * (null si c'est la dernière ou si aucune période n'est choisie).
 */
export const useNextHolidayPeriod = (
  holidayPeriods: HolidayPeriod[] | null | undefined,
  selectedPeriod: string | null | undefined,
  filterTeenOnly = false,
): HolidayPeriod | null => {
  const { periods } = useOrderedHolidayPeriods(holidayPeriods, filterTeenOnly);
  return useMemo(() => {
    if (!periods || !selectedPeriod) return null;
    const index = periods.findIndex((p) => p.id === selectedPeriod);
    return index >= 0 ? periods[index + 1] ?? null : null;
  }, [periods, selectedPeriod]);
};
