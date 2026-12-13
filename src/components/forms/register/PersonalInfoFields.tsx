
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { UseFormReturn } from "react-hook-form";
import { RegisterFormData } from "@/schemas/registerSchema";
import { CitySelect } from "../CitySelect";

interface PersonalInfoFieldsProps {
  form: UseFormReturn<RegisterFormData>;
}

export const PersonalInfoFields = ({
  form
}: PersonalInfoFieldsProps) => {
  return <>
      <FormField 
        control={form.control} 
        name="firstName" 
        render={({ field }) => (
          <FormItem>
            <FormLabel>Prénom</FormLabel>
            <FormControl>
              <Input autoComplete="given-name" autoCapitalize="words" enterKeyHint="next" {...field} />
            </FormControl>
            <FormMessage className="text-destructive" />
          </FormItem>
        )} 
      />

      <FormField 
        control={form.control} 
        name="lastName" 
        render={({ field }) => (
          <FormItem>
            <FormLabel>Nom</FormLabel>
            <FormControl>
              <Input autoComplete="family-name" autoCapitalize="words" enterKeyHint="next" {...field} />
            </FormControl>
            <FormMessage className="text-destructive" />
          </FormItem>
        )} 
      />

      <FormField
        control={form.control}
        name="city"
        render={({ field, fieldState }) => (
          <FormItem>
            <FormLabel>Commune</FormLabel>
            <FormControl>
              <CitySelect value={field.value} onChange={field.onChange} onBlur={field.onBlur} aria-invalid={!!fieldState.error} />
            </FormControl>
            <FormMessage className="text-destructive" />
          </FormItem>
        )}
      />

      <FormField 
        control={form.control} 
        name="email" 
        render={({ field }) => (
          <FormItem>
            <FormLabel>Email</FormLabel>
            <FormControl>
              <Input type="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="next" {...field} />
            </FormControl>
            <FormMessage className="text-destructive" />
          </FormItem>
        )} 
      />

      <FormField 
        control={form.control} 
        name="password" 
        render={({ field }) => (
          <FormItem>
            <FormLabel>Mot de passe</FormLabel>
            <FormControl>
              <PasswordInput autoComplete="new-password" {...field} />
            </FormControl>
            <FormMessage className="text-destructive" />
          </FormItem>
        )} 
      />
    </>;
};
