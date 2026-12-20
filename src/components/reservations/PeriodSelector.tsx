
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Tables } from "@/integrations/supabase/types";
import { useRef } from "react";
import { Palmtree } from "lucide-react";
import { useOrderedHolidayPeriods } from "@/hooks/useOrderedHolidayPeriods";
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
  const valueChangeBlocked = useRef(false);

  // Périodes filtrées (Club Ado) et triées, dans le même ordre que le bouton « période suivante »
  const {
    periods: filteredPeriods,
    isLoading: classMappingsLoading,
    isError: classMappingsError,
    refetch: refetchMappings,
  } = useOrderedHolidayPeriods(holidayPeriods, filterTeenOnly);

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
