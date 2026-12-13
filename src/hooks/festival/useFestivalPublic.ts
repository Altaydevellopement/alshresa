import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { festivalKeys } from "@/lib/festival/api";
import { fetchProgramVisible, fetchPublicProgram, programKeys } from "@/lib/festival/program";
import type { FamilyPerson } from "@/components/festival/BookingForm";

/** Y a-t-il au moins un spectacle à venir publié ? (affiche le lien « Festival ») */
export const useFestivalVisible = () =>
  useQuery({
    queryKey: festivalKeys.hasPublic,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("festival_has_public_shows");
      if (error) return false;
      return !!data;
    },
  });

export const usePublicShows = () =>
  useQuery({
    queryKey: festivalKeys.publicShows,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("festival_public_shows");
      if (error) throw error;
      return data ?? [];
    },
  });

export const useMyFestivalReservations = (enabled: boolean) =>
  useQuery({
    queryKey: festivalKeys.mine,
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("festival_my_reservations");
      if (error) throw error;
      return data ?? [];
    },
  });

/** Parent et enfants de la famille connectée, pour la liste déroulante de réservation. */
export const useFamilyPeople = (enabled: boolean) =>
  useQuery({
    queryKey: ["festival", "family-people"],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      const user = auth.user;
      if (!user) return null;
      const [profileRes, childrenRes] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("children").select("id, first_name, last_name").eq("profile_id", user.id).order("first_name"),
      ]);
      const profile = profileRes.data;
      const people: FamilyPerson[] = [];
      if (profile?.first_name && profile?.last_name) {
        people.push({ key: `adult-${user.id}`, first_name: profile.first_name, last_name: profile.last_name, kind: "adult" });
      }
      for (const c of childrenRes.data ?? []) {
        people.push({ key: `child-${c.id}`, first_name: c.first_name, last_name: c.last_name, kind: "child", child_id: c.id });
      }
      return {
        defaults: {
          first_name: profile?.first_name ?? "",
          last_name: profile?.last_name ?? "",
          email: user.email ?? "",
          // Commune du profil (si la base la connaît déjà)
          city: (profile as { city?: string } | null)?.city ?? undefined,
        },
        people,
      };
    },
  });

/** Programme papier activé et non vide ? (affiche les liens vers /festivalprogram) */
export const useFestivalProgramVisible = () =>
  useQuery({
    queryKey: programKeys.visible,
    staleTime: 5 * 60_000,
    queryFn: fetchProgramVisible,
  });

/** Pages du programme papier à feuilleter */
export const useFestivalProgram = () =>
  useQuery({
    queryKey: programKeys.public,
    staleTime: 60_000,
    queryFn: fetchPublicProgram,
  });
