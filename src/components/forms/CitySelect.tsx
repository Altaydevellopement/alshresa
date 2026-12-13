import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FAMILY_CITIES } from "@/lib/cities";

interface CitySelectProps {
  id?: string;
  value?: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  "aria-invalid"?: boolean;
}

/** Liste déroulante des communes (Amfreville-sous-les-Monts, Pîtres, Le Manoir-sur-Seine) */
export const CitySelect = ({ id, value, onChange, onBlur, ...rest }: CitySelectProps) => (
  <Select value={value || undefined} onValueChange={onChange}>
    <SelectTrigger id={id} onBlur={onBlur} aria-invalid={rest["aria-invalid"]}>
      <SelectValue placeholder="Choisissez votre commune" />
    </SelectTrigger>
    <SelectContent>
      {FAMILY_CITIES.map((c) => (
        <SelectItem key={c} value={c}>{c}</SelectItem>
      ))}
    </SelectContent>
  </Select>
);
