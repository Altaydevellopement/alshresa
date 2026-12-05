import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Save } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { OptimizedImage } from "@/lib/festival/image";
import {
  festivalKeys, PartialSaveError, removeShowImage, saveShow, type AdminShow, type ShowInput,
} from "@/lib/festival/api";
import { errorMessage, formatBytes, fromDateTimeInputs, toDateInput, toTimeInput } from "@/lib/festival/format";
import { ImageUploader, type UploadStatus } from "./ImageUploader";
import { COMPACT_BTN } from "./ui";

interface FormState {
  title: string;
  date: string;
  time: string;
  duration: string;
  venue: string;
  age: string;
  price: string;
  capacity: string;
  maxPer: string;
  description: string;
  published: boolean;
  bookingOpen: boolean;
}

const EMPTY: FormState = {
  title: "",
  date: "",
  time: "",
  duration: "",
  venue: "",
  age: "",
  price: "",
  capacity: "",
  maxPer: "10",
  description: "",
  published: false,
  bookingOpen: true,
};

const fromShow = (s: AdminShow): FormState => ({
  title: s.title,
  date: toDateInput(s.starts_at),
  time: toTimeInput(s.starts_at),
  duration: s.duration_minutes ? String(s.duration_minutes) : "",
  venue: s.venue,
  age: s.age_recommendation ?? "",
  price: s.price ?? "",
  capacity: String(s.capacity),
  maxPer: String(s.max_per_reservation),
  description: s.description ?? "",
  published: s.status === "published",
  bookingOpen: s.booking_open,
});

type Errors = Partial<Record<keyof FormState, string>>;

const validate = (f: FormState): Errors => {
  const e: Errors = {};
  if (f.title.trim().length < 2) e.title = "Indiquez le titre du spectacle.";
  if (!f.date) e.date = "Choisissez la date.";
  if (!f.time) e.time = "Choisissez l'heure.";
  if (f.venue.trim().length < 2) e.venue = "Indiquez le lieu.";
  const cap = Number(f.capacity);
  if (f.capacity === "" || !Number.isInteger(cap) || cap < 0 || cap > 100000) e.capacity = "Nombre de places entre 0 et 100 000.";
  const max = Number(f.maxPer);
  if (!Number.isInteger(max) || max < 1 || max > 100) e.maxPer = "Entre 1 et 100.";
  if (f.duration) {
    const d = Number(f.duration);
    if (!Number.isInteger(d) || d < 1 || d > 1440) e.duration = "Durée en minutes (1 à 1 440).";
  }
  return e;
};

const Field = ({
  label, htmlFor, error, hint, required, className, children,
}: {
  label: string; htmlFor: string; error?: string; hint?: string; required?: boolean; className?: string; children: ReactNode;
}) => (
  <div className={cn("space-y-1", className)}>
    <Label htmlFor={htmlFor} className="text-[12px] font-semibold">
      {label}
      {required && <span className="text-destructive" aria-hidden="true"> *</span>}
    </Label>
    {children}
    {error ? (
      <p className="text-[12px] text-destructive" role="alert">{error}</p>
    ) : hint ? (
      <p className="text-[12px] text-muted-foreground">{hint}</p>
    ) : null}
  </div>
);

const INPUT = "h-8 rounded-md px-2.5 text-[13px] md:h-8";

interface ShowFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Spectacle à modifier (null : création) */
  show: AdminShow | null;
}

export const ShowFormDialog = ({ open, onOpenChange, show }: ShowFormDialogProps) => {
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [image, setImage] = useState<OptimizedImage | null>(null);
  const [status, setStatus] = useState<UploadStatus>({ kind: "idle" });
  const [saving, setSaving] = useState(false);
  // Après un enregistrement partiel, les tentatives suivantes modifient le spectacle créé
  const [showId, setShowId] = useState<string | null>(null);
  const [currentImage, setCurrentImage] = useState<{ path: string | null; size: number | null; w: number | null; h: number | null }>({
    path: null, size: null, w: null, h: null,
  });
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(show ? fromShow(show) : EMPTY);
    setErrors({});
    setImage(null);
    setStatus({ kind: "idle" });
    setShowId(show?.id ?? null);
    setCurrentImage({
      path: show?.image_path ?? null,
      size: show?.image_size ?? null,
      w: show?.image_width ?? null,
      h: show?.image_height ?? null,
    });
  }, [open, show]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const booked = show?.spectators ?? 0;
  const capacityBelowBooked = form.capacity !== "" && Number(form.capacity) < booked;

  const refresh = () => qc.invalidateQueries({ queryKey: festivalKeys.all });

  const submit = async () => {
    const e = validate(form);
    setErrors(e);
    if (Object.keys(e).length) return;

    const input: ShowInput = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      starts_at: fromDateTimeInputs(form.date, form.time),
      duration_minutes: form.duration ? Number(form.duration) : null,
      venue: form.venue.trim(),
      age_recommendation: form.age.trim() || null,
      price: form.price.trim() || null,
      capacity: Number(form.capacity),
      max_per_reservation: Number(form.maxPer),
      status: form.published ? "published" : "draft",
      booking_open: form.bookingOpen,
    };

    setSaving(true);
    setStatus(image ? { kind: "uploading", percent: 0 } : { kind: "idle" });
    try {
      const result = await saveShow(
        showId,
        input,
        image ? { kind: "new", image } : { kind: "keep" },
        (percent) => setStatus({ kind: "uploading", percent }),
      );
      await refresh();
      if (result.warnings.length) {
        // Spectacle et affiche enregistrés, mais une étape de nettoyage reste à faire
        toast.warning("Spectacle enregistré, avec une réserve", { description: result.warnings.join(" "), duration: 10000 });
      } else {
        toast.success(show ? "Spectacle modifié." : "Spectacle créé.", {
          description: image ? `Affiche enregistrée (${formatBytes(image.size)}, WebP).` : undefined,
        });
      }
      onOpenChange(false);
    } catch (err) {
      if (err instanceof PartialSaveError) {
        setShowId(err.showId);
        await refresh();
        setStatus({ kind: "error", message: `${err.message} Cliquez à nouveau sur « Enregistrer » pour réessayer.` });
        toast.error("L'image n'a pas été enregistrée", { description: err.message });
      } else {
        setStatus({ kind: "idle" });
        toast.error("Enregistrement impossible", { description: errorMessage(err) });
      }
    } finally {
      setSaving(false);
    }
  };

  const doRemoveImage = async () => {
    if (!showId) return;
    setConfirmRemove(false);
    setRemoving(true);
    try {
      await removeShowImage(showId);
      setCurrentImage({ path: null, size: null, w: null, h: null });
      setStatus({ kind: "success", message: "Image supprimée du stockage et retirée du spectacle." });
      toast.success("Image supprimée", { description: "Le fichier a été effacé du stockage." });
    } catch (err) {
      setStatus({ kind: "error", message: errorMessage(err) });
      toast.error("Suppression de l'image incomplète", { description: errorMessage(err) });
    } finally {
      setRemoving(false);
      await refresh();
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
        <DialogContent className="max-h-[92dvh] max-w-2xl gap-3 overflow-y-auto p-4 sm:p-5">
          <DialogHeader className="space-y-1 text-left">
            <DialogTitle className="text-base">{show ? "Modifier le spectacle" : "Nouveau spectacle"}</DialogTitle>
            <DialogDescription className="text-[12px]">
              Les champs marqués * sont obligatoires. L'affiche est optimisée automatiquement avant l'envoi.
            </DialogDescription>
          </DialogHeader>

          <form
            id="festival-show-form"
            className="grid gap-3 sm:grid-cols-6"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <Field label="Titre" htmlFor="fs-title" required error={errors.title} className="sm:col-span-6">
              <Input id="fs-title" className={INPUT} value={form.title} maxLength={150} onChange={(e) => set("title", e.target.value)} />
            </Field>
            <Field label="Date" htmlFor="fs-date" required error={errors.date} className="sm:col-span-2">
              <Input id="fs-date" type="date" className={INPUT} value={form.date} onChange={(e) => set("date", e.target.value)} />
            </Field>
            <Field label="Heure" htmlFor="fs-time" required error={errors.time} className="sm:col-span-2">
              <Input id="fs-time" type="time" className={INPUT} value={form.time} onChange={(e) => set("time", e.target.value)} />
            </Field>
            <Field label="Durée (minutes)" htmlFor="fs-duration" error={errors.duration} className="sm:col-span-2">
              <Input id="fs-duration" type="number" inputMode="numeric" min={1} max={1440} className={INPUT} value={form.duration} onChange={(e) => set("duration", e.target.value)} />
            </Field>
            <Field label="Lieu" htmlFor="fs-venue" required error={errors.venue} className="sm:col-span-4">
              <Input id="fs-venue" className={INPUT} value={form.venue} maxLength={200} placeholder="Ex. Salle des fêtes de Pîtres" onChange={(e) => set("venue", e.target.value)} />
            </Field>
            <Field label="Âge conseillé" htmlFor="fs-age" className="sm:col-span-2">
              <Input id="fs-age" className={INPUT} value={form.age} maxLength={100} placeholder="Ex. Dès 3 ans" onChange={(e) => set("age", e.target.value)} />
            </Field>
            <Field label="Tarif" htmlFor="fs-price" className="sm:col-span-2">
              <Input id="fs-price" className={INPUT} value={form.price} maxLength={100} placeholder="Ex. Gratuit, 5 €" onChange={(e) => set("price", e.target.value)} />
            </Field>
            <Field
              label="Capacité (places)"
              htmlFor="fs-capacity"
              required
              error={errors.capacity}
              hint={show ? `${booked} place${booked > 1 ? "s" : ""} déjà réservée${booked > 1 ? "s" : ""}` : "Adultes et enfants comptent chacun pour une place"}
              className="sm:col-span-2"
            >
              <Input id="fs-capacity" type="number" inputMode="numeric" min={0} className={INPUT} value={form.capacity} onChange={(e) => set("capacity", e.target.value)} />
            </Field>
            <Field label="Places max. par réservation" htmlFor="fs-maxper" required error={errors.maxPer} className="sm:col-span-2">
              <Input id="fs-maxper" type="number" inputMode="numeric" min={1} max={100} className={INPUT} value={form.maxPer} onChange={(e) => set("maxPer", e.target.value)} />
            </Field>
            {capacityBelowBooked && (
              <p className="flex items-start gap-1.5 rounded-md bg-warning-soft px-2.5 py-1.5 text-[12px] text-warning sm:col-span-6">
                <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                La capacité est inférieure aux {booked} places déjà réservées : aucune réservation existante n'est supprimée, mais le spectacle restera complet.
              </p>
            )}
            <Field label="Description" htmlFor="fs-desc" className="sm:col-span-6">
              <Textarea id="fs-desc" rows={4} className="min-h-[84px] rounded-md px-2.5 py-1.5 text-[13px]" value={form.description} maxLength={5000} onChange={(e) => set("description", e.target.value)} />
            </Field>

            <div className="space-y-1 sm:col-span-6">
              <Label className="text-[12px] font-semibold">Affiche</Label>
              <ImageUploader
                currentPath={currentImage.path}
                currentSize={currentImage.size}
                currentDimensions={{ width: currentImage.w, height: currentImage.h }}
                value={image}
                onChange={(img) => {
                  setImage(img);
                  setStatus({ kind: "idle" });
                }}
                onRemoveCurrent={showId ? () => setConfirmRemove(true) : undefined}
                removingCurrent={removing}
                status={status}
                disabled={saving}
              />
            </div>

            <div className="flex flex-col gap-2 rounded-md border border-border/80 bg-surface/40 p-2.5 sm:col-span-6 sm:flex-row sm:gap-6">
              <label className="flex items-center gap-2 text-[13px]">
                <Switch checked={form.published} onCheckedChange={(v) => set("published", v)} aria-label="Visible sur le site" />
                <span>
                  <span className="font-semibold">Visible sur le site</span>
                  <span className="block text-[12px] text-muted-foreground">{form.published ? "Publié" : "Brouillon : visible seulement ici"}</span>
                </span>
              </label>
              <label className="flex items-center gap-2 text-[13px]">
                <Switch checked={form.bookingOpen} onCheckedChange={(v) => set("bookingOpen", v)} aria-label="Réservations ouvertes" />
                <span>
                  <span className="font-semibold">Réservations ouvertes</span>
                  <span className="block text-[12px] text-muted-foreground">{form.bookingOpen ? "Le public peut réserver" : "Fermées"}</span>
                </span>
              </label>
            </div>
          </form>

          <DialogFooter className="gap-2 border-t border-border pt-3 sm:gap-2">
            <Button type="button" variant="ghost" className={COMPACT_BTN} onClick={() => onOpenChange(false)} disabled={saving}>
              Annuler
            </Button>
            <Button type="submit" form="festival-show-form" className={COMPACT_BTN} loading={saving}>
              {!saving && <Save aria-hidden="true" />}
              {saving ? (status.kind === "uploading" ? `Envoi ${status.percent} %` : "Enregistrement…") : "Enregistrer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmRemove} onOpenChange={setConfirmRemove}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">Supprimer l'affiche ?</AlertDialogTitle>
            <AlertDialogDescription className="text-[13px]">
              Le fichier sera définitivement effacé du stockage et retiré du spectacle. Cette action est immédiate.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className={COMPACT_BTN}>Annuler</AlertDialogCancel>
            <AlertDialogAction className={cn(COMPACT_BTN, "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/90")} onClick={() => void doRemoveImage()}>
              Supprimer l'image
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
