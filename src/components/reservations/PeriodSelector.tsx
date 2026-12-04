
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Tables } from "@/integrations/supabase/types";
import { useEffect, useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Palmtree } from "lucide-react";
import { EmptyState, ErrorState, LoadingState, SelectableCard } from "@/components/design";

interface PeriodSelectorProps {
  selectedPeriod: string;
  setSelectedPeriod: (periodId: string) => void;
  holidayPeriods?: Tables<"available_holiday_periods">[] | null;
  filterTeenOnly?: boolean;
  /** "cards" : cartes sélectionnables (assistant de réservation) */
  variant?: "select" | "cards";
  /** Périodes en cours de chargement : évite d'afficher « Aucune période ouverte » trop tôt */
  loading?: boolean;
  /** Échec du chargement des périodes */
  error?: boolean;
  onRetry?: () => void;
}

export const PeriodSelector = ({
  selectedPeriod,
  setSelectedPeriod,
  holidayPeriods,
  filterTeenOnly = false,
  variant = "select",
  loading = false,
  error = false,
  onRetry,
}: PeriodSelectorProps) => {
  const [filteredPeriods, setFilteredPeriods] = useState<Tables<"available_holiday_periods">[] | null | undefined>(holidayPeriods);
  const valueChangeBlocked = useRef(false);

  // Récupérer les mappings de classes pour filtrer les périodes
  const { data: classMappings, isLoading: classMappingsLoading, isError: classMappingsError, refetch: refetchMappings } = useQuery({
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

  // Filtrer les périodes lorsque les mappings sont chargés
  useEffect(() => {
    if (filterTeenOnly && classMappings && holidayPeriods) {
      // Extraire les IDs mappés comme adolescents et l'ensemble de tous les IDs mappés
      const teenPeriodIds = classMappings
        .filter((m: any) => m.category === "adolescent")
        .map((m: any) => m.holiday_period_id);
      const allMappedPeriodIds = new Set(classMappings.map((m: any) => m.holiday_period_id));
      
      // Règles spécifiques été
      const includedSummerPeriods = ["ETE-01", "ETE-02", "ETE-03", "ETE-04", "ETE-05", "ETE-06", "ETE-07"];
      const excludedSummerPeriods = ["ETE-08"];
      
      // Périodes d'été à toujours inclure (début d'été)
      const summerPeriods = holidayPeriods.filter(period => 
        period.name && includedSummerPeriods.includes(period.name)
      );
      
      // Périodes avec mapping adolescent explicite (hors été exclu)
      const periodsWithTeenMapping = holidayPeriods.filter(period => 
        teenPeriodIds.includes(period.id) && 
        !(period.name && excludedSummerPeriods.includes(period.name))
      );
      
      // Périodes sans aucun mapping (incluses par défaut pour éviter d'en masquer par erreur)
      const periodsWithoutMappings = holidayPeriods.filter(period => 
        !allMappedPeriodIds.has(period.id) && 
        !(period.name && excludedSummerPeriods.includes(period.name))
      );
      
      // Combiner et dédupliquer
      const uniquePeriods = [
        ...new Map(
          [...periodsWithTeenMapping, ...periodsWithoutMappings, ...summerPeriods]
            .map(item => [item.id, item])
        ).values()
      ];
      
      // Tri: été en ordre (ETE-01..), sinon par date
      const sortedPeriods = [...uniquePeriods].sort((a, b) => {
        const aMatch = a.name?.match(/^(ETE)-(\d+)$/);
        const bMatch = b.name?.match(/^(ETE)-(\d+)$/);
        if (aMatch && bMatch) return parseInt(aMatch[2]) - parseInt(bMatch[2]);
        if (aMatch) return -1;
        if (bMatch) return 1;
        return new Date(a.start_date).getTime() - new Date(b.start_date).getTime();
      });
      
      setFilteredPeriods(sortedPeriods);
    } else if (holidayPeriods) {
      // Trier toutes les périodes selon l'ordre spécifique pour les périodes d'été
      const sortedPeriods = [...holidayPeriods].sort((a, b) => {
        const aMatch = a.name?.match(/^(ETE)-(\d+)$/);
        const bMatch = b.name?.match(/^(ETE)-(\d+)$/);
        if (aMatch && bMatch) return parseInt(aMatch[2]) - parseInt(bMatch[2]);
        if (aMatch) return -1;
        if (bMatch) return 1;
        return new Date(a.start_date).getTime() - new Date(b.start_date).getTime();
      });
      setFilteredPeriods(sortedPeriods);
    }
  }, [holidayPeriods, classMappings, filterTeenOnly]);

  // Handler sécurisé avec anti-rebond pour éviter les sélections multiples
  const handlePeriodChange = (value: string) => {
    if (valueChangeBlocked.current) return;
    
    valueChangeBlocked.current = true;
    
    // Utiliser setTimeout pour éviter les boucles React de mise à jour d'état
    setTimeout(() => {
      try {
        setSelectedPeriod(value);
      } catch (error) {
        console.error("[PeriodSelector] Erreur lors du changement de période:", error);
      } finally {
        // Débloquer après un délai pour éviter les mises à jour en cascade
        setTimeout(() => {
          valueChangeBlocked.current = false;
        }, 100);
      }
    }, 0);
  };

  if (variant === "cards") {
    if (error || (filterTeenOnly && classMappingsError)) {
      return (
        <ErrorState
          title="Impossible de charger les périodes"
          onRetry={() => {
            onRetry?.();
            if (filterTeenOnly) refetchMappings();
          }}
        />
      );
    }
    if (loading || (filterTeenOnly && classMappingsLoading)) {
      return <LoadingState rows={2} label="Chargement des périodes…" />;
    }
    if (!filteredPeriods || filteredPeriods.length === 0) {
      return (
        <EmptyState
          icon={Palmtree}
          title="Aucune période ouverte"
          description="Aucune période de vacances n'est ouverte à la réservation pour le moment."
        />
      );
    }
    return (
      <div role="group" aria-label="Période de vacances" className="grid gap-3 sm:grid-cols-2">
        {filteredPeriods.map((period) => (
          <SelectableCard
            key={period.id}
            selected={selectedPeriod === period.id}
            onSelect={() => handlePeriodChange(period.id)}
            icon={
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-subtle text-primary-ink" aria-hidden="true">
                <Palmtree className="h-5 w-5" />
              </span>
            }
            title={period.name}
            subtitle={`Du ${format(new Date(period.start_date), "d MMMM", { locale: fr })} au ${format(new Date(period.end_date), "d MMMM yyyy", { locale: fr })}`}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2" onClick={e => e.stopPropagation()}>
      <label className="text-sm font-medium">Sélectionner une période</label>
      <Select value={selectedPeriod} onValueChange={handlePeriodChange}>
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Choisir une période" />
        </SelectTrigger>
        <SelectContent>
          {filteredPeriods?.map((period) => (
            <SelectItem key={period.id} value={period.id}>
              {format(new Date(period.start_date), "d MMMM yyyy", { locale: fr })} au{" "}
              {format(new Date(period.end_date), "d MMMM yyyy", { locale: fr })}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
