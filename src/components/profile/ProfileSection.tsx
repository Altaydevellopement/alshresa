
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { User, Mail, CheckSquare, Square, MapPin } from "lucide-react"
import { ProfileData } from "@/types/profile"
import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { supabase } from "@/integrations/supabase/client"
import { CitySelect } from "@/components/forms/CitySelect"
import { isFamilyCity } from "@/lib/cities"

interface ProfileSectionProps {
  profile: ProfileData
  onEdit?: () => void  // Make onEdit optional with the ? operator
}

export function ProfileSection({ profile, onEdit }: ProfileSectionProps) {
  const qc = useQueryClient()
  const [city, setCity] = useState(profile?.city)
  const [savingCity, setSavingCity] = useState(false)

  // Changement de commune : enregistré immédiatement
  const changeCity = async (value: string) => {
    if (!isFamilyCity(value) || value === city) return
    const previous = city
    setCity(value)
    setSavingCity(true)
    const { error } = await supabase.from("profiles").update({ city: value }).eq("id", profile.id)
    setSavingCity(false)
    if (error) {
      setCity(previous)
      toast.error("La commune n'a pas pu être enregistrée.")
      return
    }
    toast.success("Commune enregistrée.")
    qc.invalidateQueries({ queryKey: ["profile"] })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Informations personnelles</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="flex items-start space-x-4">
            <User className="h-5 w-5 text-primary mt-1" aria-hidden="true" />
            <div className="text-left">
              <p className="text-sm text-muted-foreground">Prénom</p>
              <p className="text-base font-semibold break-all">{profile?.first_name || '-'}</p>
            </div>
          </div>
          
          <div className="flex items-start space-x-4">
            <User className="h-5 w-5 text-primary mt-1" aria-hidden="true" />
            <div className="text-left">
              <p className="text-sm text-muted-foreground">Nom</p>
              <p className="text-base font-semibold break-all">{profile?.last_name || '-'}</p>
            </div>
          </div>

          {city !== undefined && (
            <div className="flex items-start space-x-4">
              <MapPin className="h-5 w-5 text-primary mt-1" aria-hidden="true" />
              <div className="w-full max-w-xs text-left">
                <label htmlFor="profile-city" className="text-sm text-muted-foreground">Commune</label>
                <div className="mt-1" aria-busy={savingCity}>
                  <CitySelect id="profile-city" value={city} onChange={changeCity} />
                </div>
              </div>
            </div>
          )}

          <div className="flex items-start space-x-4">
            <Mail className="h-5 w-5 text-primary mt-1" aria-hidden="true" />
            <div className="text-left">
              <p className="text-sm text-muted-foreground">Email</p>
              <p className="text-base font-semibold break-all">{profile?.email}</p>
            </div>
          </div>
        </div>

        <div className="flex items-start space-x-4 pt-4 border-t">
          <div className="flex items-center">
            {profile?.automatic_payment ? (
              <CheckSquare className="h-5 w-5 text-primary mt-1" />
            ) : (
              <Square className="h-5 w-5 text-muted-foreground mt-1" />
            )}
          </div>
          <div className="text-left">
            <p className="text-sm text-muted-foreground">
              Prélèvement automatique 
              <span className="text-xs block text-muted-foreground italic mt-1">
                (Pour activer ou désactiver le prélèvement automatique de vos factures, merci de contacter l'accueil.)
              </span>
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
