import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2, Loader2, Mail, RotateCcw, Send } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { emailingRecipientsCount, festivalKeys, sendEmailing, type AdminShow, type EmailingResult } from "@/lib/festival/api";
import { errorMessage, formatShowDate, plural } from "@/lib/festival/format";
import { COMPACT_BTN } from "./ui";

export type EmailingPreset = "cancellation" | "information";

const presetText = (show: AdminShow, preset: EmailingPreset) => {
  const when = formatShowDate(show.starts_at);
  if (preset === "cancellation") {
    return {
      subject: `Annulation du spectacle « ${show.title} »`,
      message:
        `Bonjour,\n\nNous sommes au regret de vous informer que le spectacle « ${show.title} » prévu le ${when} (${show.venue}) est annulé.\n\n` +
        "Nous vous prions de nous excuser pour ce désagrément.\n\nL'équipe de l'Espace des 2 rives",
    };
  }
  return {
    subject: `Spectacle « ${show.title} » : information`,
    message: `Bonjour,\n\nVous avez réservé pour le spectacle « ${show.title} » du ${when} (${show.venue}).\n\n\n\nL'équipe de l'Espace des 2 rives`,
  };
};

interface EmailingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  show: AdminShow | null;
  preset: EmailingPreset;
}

/** Emailing aux personnes ayant réservé (un email individuel par adresse, via Brevo). */
export const EmailingDialog = ({ open, onOpenChange, show, preset }: EmailingDialogProps) => {
  const qc = useQueryClient();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<EmailingResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && show) {
      const t = presetText(show, preset);
      setSubject(t.subject);
      setMessage(t.message);
      setResult(null);
      setError(null);
    }
  }, [open, show, preset]);

  const recipients = useQuery({
    queryKey: ["festival", "emailing-count", show?.id],
    queryFn: () => emailingRecipientsCount(show!.id),
    enabled: open && !!show,
    staleTime: 0,
  });

  const send = async (only?: string[]) => {
    if (!show) return;
    setSending(true);
    setError(null);
    try {
      const r = await sendEmailing(show.id, subject.trim(), message.trim(), only);
      setResult(r);
      await qc.invalidateQueries({ queryKey: festivalKeys.adminShows });
      if (r.failed.length === 0) {
        toast.success("Emailing envoyé", { description: `${plural(r.sent, "email envoyé", "emails envoyés")}.` });
      } else {
        toast.error("Emailing incomplet", {
          description: `${plural(r.sent, "email envoyé", "emails envoyés")}, ${plural(r.failed.length, "échec")}.`,
        });
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  const count = recipients.data ?? 0;
  const valid = subject.trim().length >= 3 && message.trim().length >= 10;

  return (
    <Dialog open={open} onOpenChange={(o) => !sending && onOpenChange(o)}>
      <DialogContent className="max-h-[92dvh] max-w-xl gap-3 overflow-y-auto p-4 sm:p-5">
        <DialogHeader className="space-y-1 text-left">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Mail className="h-4 w-4 text-primary" aria-hidden="true" />
            Prévenir les spectateurs par email
          </DialogTitle>
          <DialogDescription className="text-[12px]">
            {show?.title} · chaque personne reçoit un email individuel (les adresses ne sont pas visibles des autres).
          </DialogDescription>
        </DialogHeader>

        <p className="text-[13px]">
          {recipients.isLoading ? (
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Calcul des destinataires…
            </span>
          ) : (
            <>
              Destinataires : <span className="font-semibold">{plural(count, "adresse email", "adresses email")}</span>
            </>
          )}
        </p>

        {result ? (
          <div className="space-y-2 text-[13px]" aria-live="polite">
            <p className="flex items-center gap-1.5 font-semibold text-success">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {plural(result.sent, "email envoyé", "emails envoyés")} sur {result.recipients}
            </p>
            {result.failed.length > 0 && (
              <div className="rounded-md bg-destructive-soft px-3 py-2 text-[12px] text-destructive">
                <p className="font-semibold">{plural(result.failed.length, "envoi a échoué", "envois ont échoué")} :</p>
                <p className="mt-0.5 break-words">{result.failed.join(", ")}</p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="em-subject" className="text-[12px] font-semibold">Objet</Label>
              <Input id="em-subject" value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} className="h-8 rounded-md px-2.5 text-[13px] md:h-8" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="em-message" className="text-[12px] font-semibold">Message</Label>
              <Textarea id="em-message" value={message} maxLength={5000} rows={9} onChange={(e) => setMessage(e.target.value)} className="rounded-md px-2.5 py-1.5 text-[13px]" />
            </div>
          </div>
        )}

        {error && (
          <p className="flex items-start gap-1.5 rounded-md bg-destructive-soft px-3 py-2 text-[12px] font-semibold text-destructive" role="alert">
            <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Envoi impossible : {error}
          </p>
        )}

        <DialogFooter className="gap-2 border-t border-border pt-3 sm:gap-2">
          <Button type="button" variant="ghost" className={COMPACT_BTN} onClick={() => onOpenChange(false)} disabled={sending}>
            {result ? "Fermer" : "Annuler"}
          </Button>
          {result ? (
            result.failed.length > 0 && (
              <Button type="button" className={COMPACT_BTN} loading={sending} onClick={() => void send(result.failed)}>
                {!sending && <RotateCcw aria-hidden="true" />}
                Renvoyer aux {result.failed.length} adresse{result.failed.length > 1 ? "s" : ""} en échec
              </Button>
            )
          ) : (
            <Button type="button" className={COMPACT_BTN} loading={sending} disabled={!valid || count === 0} onClick={() => void send()}>
              {!sending && <Send aria-hidden="true" />}
              Envoyer à {plural(count, "personne")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
