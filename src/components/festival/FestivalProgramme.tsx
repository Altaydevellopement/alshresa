import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Ban, CalendarDays, CheckCircle2, Clock, Euro, MapPin, Theater, Ticket, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/design";
import { cn } from "@/lib/utils";
import { festivalKeys, type PublicShow } from "@/lib/festival/api";
import { asShowState, formatDuration, formatShowDate, plural, SHOW_STATE_LABEL } from "@/lib/festival/format";
import { festivalImageUrl } from "@/lib/festival/storage";
import { usePublicShows } from "@/hooks/festival/useFestivalPublic";
import { BookingForm, type BookingSuccess, type FamilyPerson } from "./BookingForm";

interface FestivalProgrammeProps {
  mode: "public" | "family";
  defaults?: { first_name?: string; last_name?: string; email?: string };
  people?: FamilyPerson[];
}

const Meta = ({ icon: Icon, children }: { icon: typeof Clock; children: React.ReactNode }) => (
  <span className="inline-flex items-center gap-1.5">
    <Icon className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
    {children}
  </span>
);

const ShowCard = ({ show, onBook, onPoster }: { show: PublicShow; onBook: () => void; onPoster: () => void }) => {
  const state = asShowState(show.state);
  const [expanded, setExpanded] = useState(false);
  const poster = festivalImageUrl(show.image_path);
  const duration = formatDuration(show.duration_minutes);
  const long = (show.description?.length ?? 0) > 220;

  return (
    <article className={cn("flex flex-col overflow-hidden rounded-lg border border-border/80 bg-card shadow-xs sm:flex-row", state === "cancelled" && "opacity-80")}>
      {poster ? (
        <button
          type="button"
          onClick={onPoster}
          className="relative shrink-0 bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-44"
          aria-label={`Agrandir l'affiche de ${show.title}`}
        >
          <img
            src={poster}
            alt={`Affiche : ${show.title}`}
            loading="lazy"
            decoding="async"
            className="h-56 w-full object-contain sm:h-full sm:max-h-64 sm:object-cover"
          />
        </button>
      ) : (
        <div className="hidden shrink-0 items-center justify-center bg-primary-subtle/60 text-primary sm:flex sm:w-44" aria-hidden="true">
          <Theater className="h-10 w-10" strokeWidth={1.5} />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4">
        <p className="text-[13px] font-semibold capitalize-first text-primary-ink">{formatShowDate(show.starts_at)}</p>
        <h2 className={cn("text-lg font-bold leading-snug", state === "cancelled" && "line-through decoration-2")}>{show.title}</h2>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-foreground-secondary">
          <Meta icon={MapPin}>{show.venue}</Meta>
          {duration && <Meta icon={Clock}>{duration}</Meta>}
          {show.age_recommendation && <Meta icon={Users}>{show.age_recommendation}</Meta>}
          {show.price && <Meta icon={Euro}>{show.price}</Meta>}
        </div>
        {show.description && (
          <div className="text-[14px] text-foreground-secondary">
            <p className={cn("whitespace-pre-line", !expanded && long && "line-clamp-3")}>{show.description}</p>
            {long && (
              <button type="button" className="mt-0.5 text-[13px] font-semibold text-link hover:underline" onClick={() => setExpanded((e) => !e)}>
                {expanded ? "Réduire" : "Lire la suite"}
              </button>
            )}
          </div>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
          {state === "open" ? (
            <span className="text-[13px] font-semibold text-success">
              {plural(show.remaining, "place disponible", "places disponibles")}
            </span>
          ) : (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-semibold",
                state === "cancelled" ? "bg-warning-soft text-warning" : state === "full" ? "bg-destructive-soft text-destructive" : "bg-surface text-foreground-secondary",
              )}
            >
              <Ban className="h-3.5 w-3.5" aria-hidden="true" />
              {state === "cancelled" ? "Spectacle annulé" : SHOW_STATE_LABEL[state]}
            </span>
          )}
          <Button className="h-9 rounded-md px-3 text-[13px] md:h-9" onClick={onBook} disabled={state !== "open"}>
            <Ticket aria-hidden="true" />
            Réserver
          </Button>
        </div>
      </div>
    </article>
  );
};

/** Programme du Festival et réservation (pages publique et familles). */
export const FestivalProgramme = ({ mode, defaults, people }: FestivalProgrammeProps) => {
  const qc = useQueryClient();
  const shows = usePublicShows();
  const [booking, setBooking] = useState<PublicShow | null>(null);
  const [success, setSuccess] = useState<BookingSuccess | null>(null);
  const [poster, setPoster] = useState<PublicShow | null>(null);

  if (shows.isLoading) return <LoadingState rows={3} />;
  if (shows.isError) return <ErrorState onRetry={() => void shows.refetch()} />;

  const upcoming = (shows.data ?? []).filter((s) => s.state !== "past");
  if (upcoming.length === 0) {
    return (
      <EmptyState
        icon={Theater}
        title="Aucun spectacle à l'affiche pour le moment"
        description="Le programme du Festival sera publié ici dès qu'il sera prêt."
      />
    );
  }

  const close = () => {
    setBooking(null);
    setSuccess(null);
  };

  return (
    <>
      <div className="space-y-4">
        {upcoming.map((s) => (
          <ShowCard key={s.id} show={s} onBook={() => { setSuccess(null); setBooking(s); }} onPoster={() => setPoster(s)} />
        ))}
      </div>

      <Dialog open={!!booking} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-h-[92dvh] max-w-2xl gap-3 overflow-y-auto p-4 sm:p-5">
          {booking && !success && (
            <>
              <DialogHeader className="space-y-1 text-left">
                <DialogTitle className="text-base">Réserver — {booking.title}</DialogTitle>
                <DialogDescription className="text-[13px] capitalize-first">
                  {formatShowDate(booking.starts_at)} · {booking.venue} · {plural(booking.remaining, "place disponible", "places disponibles")}
                </DialogDescription>
              </DialogHeader>
              <BookingForm
                key={booking.id}
                show={booking}
                mode={mode}
                defaults={defaults}
                people={people}
                onCancel={close}
                onSuccess={(r) => {
                  setSuccess(r);
                  void qc.invalidateQueries({ queryKey: festivalKeys.all });
                }}
              />
            </>
          )}
          {booking && success && (
            <div className="space-y-4 py-2 text-center" role="status">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success" aria-hidden="true">
                <CheckCircle2 className="h-6 w-6" />
              </span>
              <div className="space-y-1">
                <DialogTitle className="text-lg">Réservation confirmée</DialogTitle>
                <DialogDescription className="text-[14px]">
                  {plural(success.spectators.length, "place réservée", "places réservées")} pour « {booking.title} ».
                </DialogDescription>
              </div>
              <p className="mx-auto inline-flex items-center gap-2 rounded-md bg-primary-subtle px-3 py-2 font-mono text-lg font-bold text-primary-ink">
                <Ticket className="h-5 w-5" aria-hidden="true" /> {success.reservation_number}
              </p>
              <div className="mx-auto max-w-md space-y-1 text-[13px] text-foreground-secondary">
                <p className="capitalize-first"><CalendarDays className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />{formatShowDate(booking.starts_at)} · {booking.venue}</p>
                <p>{success.spectators.map((s) => `${s.first_name} ${s.last_name}`).join(", ")}</p>
                <p>
                  Notez ce numéro de réservation. En cas de changement, nous vous écrirons à <strong>{success.email}</strong>.
                </p>
              </div>
              <Button className="h-9 rounded-md px-4 text-[13px]" onClick={close}>Fermer</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!poster} onOpenChange={(o) => !o && setPoster(null)}>
        <DialogContent className="max-h-[95dvh] max-w-3xl p-2">
          <DialogTitle className="sr-only">Affiche : {poster?.title}</DialogTitle>
          <DialogDescription className="sr-only">Affiche du spectacle en grand format</DialogDescription>
          {poster?.image_path && (
            <img
              src={festivalImageUrl(poster.image_path) ?? undefined}
              alt={`Affiche : ${poster.title}`}
              className="mx-auto max-h-[88dvh] w-auto rounded-[4px] object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};
