import { Link } from "react-router-dom";
import { BookOpen, Theater } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Navbar } from "@/components/ui/navbar";
import { DevCredit } from "@/components/layout/DevCredit";
import { PageHeader } from "@/components/design";
import { FestivalProgramme } from "@/components/festival/FestivalProgramme";
import { useAuth } from "@/hooks/useAuth";
import { useFamilyPeople, useFestivalProgramVisible } from "@/hooks/festival/useFestivalPublic";

/** Page publique du Festival : programme et réservation, avec ou sans compte. */
const Festival = () => {
  const { isAuthenticated } = useAuth();
  const family = useFamilyPeople(isAuthenticated);
  const { data: programVisible } = useFestivalProgramVisible();

  return (
    <div className="min-h-dvh bg-background">
      <Navbar />
      <main className="mx-auto w-full max-w-4xl space-y-5 px-4 py-6 md:px-8 md:py-8">
        <PageHeader
          icon={Theater}
          title="Festival"
          description={
            isAuthenticated
              ? "Choisissez un spectacle puis les membres de votre famille qui viendront."
              : "Réservez vos places en quelques secondes, sans créer de compte. Adultes et enfants comptent chacun pour une place."
          }
          actions={
            programVisible && (
              <Button asChild variant="outline">
                <Link to="/festivalprogram">
                  <BookOpen aria-hidden="true" />
                  Feuilleter le programme
                </Link>
              </Button>
            )
          }
        />
        <FestivalProgramme
          mode={isAuthenticated && family.data ? "family" : "public"}
          defaults={family.data?.defaults}
          people={family.data?.people}
        />
      </main>
      <DevCredit />
    </div>
  );
};

export default Festival;
