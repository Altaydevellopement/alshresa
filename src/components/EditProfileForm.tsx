
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { CitySelect } from "@/components/forms/CitySelect"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { ProfileData } from "@/types/profile"
import { useProfileUpdate, profileFormSchema, ProfileFormData } from "@/hooks/useProfileUpdate"
import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"

interface EditProfileFormProps {
  initialData: ProfileData
  onSuccess: () => void
}

export function EditProfileForm({ initialData, onSuccess }: EditProfileFormProps) {
  const { updateProfile } = useProfileUpdate()
  const [showEmailDialog, setShowEmailDialog] = useState(false)

  const form = useForm<ProfileFormData>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      first_name: initialData.first_name || "",
      last_name: initialData.last_name || "",
      email: initialData.email,
      automatic_payment: initialData.automatic_payment || false,
      city: initialData.city,
    },
  })

  const onSubmit = async (values: ProfileFormData) => {
    if (values.email !== initialData.email) {
      setShowEmailDialog(true)
      return
    }
    // Ensure we preserve the original automatic_payment value
    const dataToUpdate = {
      ...values,
      automatic_payment: initialData.automatic_payment,
    }
    await updateProfile(dataToUpdate, initialData.email, () => {
      onSuccess()
      window.location.reload()
    })
  }

  return (
    <>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="first_name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Prénom</FormLabel>
                <FormControl>
                  <Input autoComplete="given-name" autoCapitalize="words" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="last_name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Nom</FormLabel>
                <FormControl>
                  <Input autoComplete="family-name" autoCapitalize="words" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {initialData.city !== undefined && (
            <FormField
              control={form.control}
              name="city"
              render={({ field, fieldState }) => (
                <FormItem>
                  <FormLabel>Commune</FormLabel>
                  <FormControl>
                    <CitySelect value={field.value} onChange={field.onChange} onBlur={field.onBlur} aria-invalid={!!fieldState.error} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input type="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {/* Removed the automatic_payment form field */}
          <div className="flex justify-end gap-4">
            <Button type="submit">Enregistrer</Button>
          </div>
        </form>
      </Form>

      <Dialog open={showEmailDialog} onOpenChange={setShowEmailDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Changer d'email</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Pour changer votre email, un lien de vérification sera envoyé à votre nouvelle adresse.
            </p>
            <div className="flex justify-end gap-4">
              <Button variant="outline" onClick={() => setShowEmailDialog(false)}>
                Annuler
              </Button>
              <Button onClick={() => {
                const values = form.getValues()
                // Ensure we preserve the original automatic_payment value
                const dataToUpdate = {
                  ...values,
                  automatic_payment: initialData.automatic_payment,
                }
                updateProfile(dataToUpdate, initialData.email, () => {
                  setShowEmailDialog(false)
                  onSuccess()
                  window.location.reload()
                })
              }}>
                Confirmer
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
