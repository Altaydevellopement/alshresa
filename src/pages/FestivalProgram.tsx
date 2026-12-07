import { useCallback, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Eye, Ticket } from "lucide-react";
import { Navbar } from "@/components/ui/navbar";
import { Button } from "@/components/ui/button";
import { DevCredit } from "@/components/layout/DevCredit";
import { EmptyState, ErrorState, PageHeader } from "@/components/design";
import { Skeleton } from "@/components/ui/skeleton";
import { ProgramBook } from "@/components/festival/program/ProgramBook";
import { useFestivalProgram, useFestivalVisible } from "@/hooks/festival/useFestivalPublic";
import { festivalImageUrl } from "@/lib/festival/storage";

/**
 * /festivalprogram : le programme papier du Festival, à feuilleter.
 * Activée et alimentée depuis Administration › Festival › Programme papier.
 */
const FestivalProgram = () => {
  const program = useFestivalProgram();
  const { data: festivalVisible } = useFestivalVisible();
  const [params, setParams] = useSearchParams();

  const pages = useMemo(
    () =>
      (program.data?.pages ?? []).map((p) => ({
        id: p.id,
        url: festivalImageUrl(p.image_path) ?? "",
        width: p.image_width,
        height: p.image_height,
      })),
    [program.data],
  );

  // Page courante dans l'adresse (?page=5) : lien partageable, reprise après rechargement
  const requested = Number.parseInt(params.get("page") ?? "1", 10);
  const index = pages.length ? Math.min(pages.length - 1, Math.max(0, (Number.isFinite(requested) ? requested : 1) - 1)) : 0;
  const setIndex = useCallback(
    (i: number) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (i <= 0) next.delete("page");
          else next.set("page", String(i + 1));
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  const enabled = !!program.data?.enabled;
  // Pages reçues alors que la page est désactivée : seul un administrateur les voit (aperçu)
  const adminPreview = !enabled && pages.length > 0;

  return (
    <div className="min-h-dvh bg-background">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl space-y-4 px-4 py-5 md:px-8 md:py-6">
        <PageHeader
          picto="festival"
          title="Programme du Festival"
          description="Feuilletez la version numérique du programme papier."
          actions={
            festivalVisible && (
              <Button asChild>
                <Link to="/festival">
                  <Ticket aria-hidden="true" />
                  Réserver des places
                </Link>
              </Button>
            )
          }
        />

        {adminPreview && (
          <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-[13px] text-warning">
            <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <strong className="font-semibold">Aperçu administrateur.</strong> Cette page est désactivée : les visiteurs voient
              un message d'attente à la place du programme.
            </span>
            <Link to="/admin/festival/programme" className="font-semibold underline underline-offset-2">
              Activer la page
            </Link>
          </div>
        )}

        {program.isLoading ? (
          <div className="space-y-3" aria-busy="true">
            <span className="sr-only">Chargement du programme…</span>
            <Skeleton className="h-[calc(100dvh-15rem)] min-h-[380px] w-full rounded-2xl" />
            <Skeleton className="mx-auto h-10 w-64 rounded-lg" />
          </div>
        ) : program.isError ? (
          <ErrorState
            title="Impossible d'afficher le programme"
            onRetry={() => void program.refetch()}
          />
        ) : pages.length === 0 ? (
          <div className="rounded-2xl bg-surface">
            <EmptyState
              picto="program"
              title={enabled ? "Le programme sera bientôt en ligne" : "Le programme n'est pas encore disponible"}
              description="Revenez un peu plus tard pour feuilleter le programme du Festival."
              action={
                <Button asChild variant="outline">
                  <Link to={festivalVisible ? "/festival" : "/"}>{festivalVisible ? "Voir les spectacles" : "Retour à l'accueil"}</Link>
                </Button>
              }
            />
          </div>
        ) : (
          <ProgramBook pages={pages} index={index} onIndexChange={setIndex} />
        )}
      </main>
      <DevCredit />
    </div>
  );
};

export default FestivalProgram;
