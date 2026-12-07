import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface ChildrenFiltersProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedClass: string;
  onClassChange: (value: string) => void;
  selectedGroup: string;
  onGroupChange: (value: string) => void;
}

const CLASSES = ["PS", "MS", "GS", "CP", "CE1", "CE2", "CM1", "CM2", "6EME", "5EME", "4EME", "3EME"];

/** Barre de filtres compacte (une ligne sur ordinateur). */
export const ChildrenFilters = ({
  searchQuery,
  onSearchChange,
  selectedClass,
  onClassChange,
  selectedGroup,
  onGroupChange,
}: ChildrenFiltersProps) => {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="relative sm:w-64">
        <Label htmlFor="children-search" className="sr-only">Rechercher</Label>
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          id="children-search"
          type="search"
          placeholder="Rechercher un enfant ou un parent…"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-8"
        />
      </div>
      <Select value={selectedClass} onValueChange={onClassChange}>
        <SelectTrigger className="sm:w-44" aria-label="Classe">
          <SelectValue placeholder="Classe" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Toutes les classes</SelectItem>
          {CLASSES.map((c) => (
            <SelectItem key={c} value={c}>{c}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={selectedGroup} onValueChange={onGroupChange}>
        <SelectTrigger className="sm:w-44" aria-label="Groupe">
          <SelectValue placeholder="Groupe" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Tous les groupes</SelectItem>
          <SelectItem value="maternelle">Maternelle</SelectItem>
          <SelectItem value="primaire">Élémentaire</SelectItem>
          <SelectItem value="ado">Ado</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
};
