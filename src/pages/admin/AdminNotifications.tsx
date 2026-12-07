import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { toast } from "sonner";
import { Bell, ChevronRight, Megaphone, Send, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { flushPushQueue } from "@/lib/push";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/design";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const TITLE_MAX = 120;
const BODY_MAX = 2000;

const AUDIENCES: { value: string; label: string; short: string }[] = [
  { value: "all", label: "Toutes les familles", short: "Toutes les familles" },
  { value: "kindergarten", label: "Familles avec un enfant en maternelle", short: "Maternelle" },
  { value: "primary", label: "Familles avec un enfant en élémentaire", short: "Élémentaire" },
  { value: "teen", label: "Familles avec un enfant au Club Ado", short: "Club Ado" },
];
const audienceLabel = (v: string) => AUDIENCES.find((a) => a.value === v)?.short ?? v;

// Pages de l'espace familles vers lesquelles l'annonce peut renvoyer
const LINKS: { value: string; label: string }[] = [
  { value: "none", label: "Aucun lien" },
  { value: "/dashboard", label: "Tableau de bord" },
  { value: "/wednesday-reservations", label: "Réserver — Mercredis" },
  { value: "/holiday-reservations", label: "Réserver — Vacances scolaires" },
  { value: "/teenholiday-reservations", label: "Réserver — Club Ado" },
  { value: "/holiday-program", label: "Programme des vacances" },
  { value: "/waitlist", label: "Liste d'attente" },
  { value: "/rdv", label: "Rendez-vous" },
  { value: "/prices", label: "Tarifs" },
  { value: "/terms-of-operation", label: "Règlement" },
  { value: "/children", label: "Mes enfants" },
  { value: "/profile", label: "Mon compte" },
];
const linkLabel = (v: string | null) => LINKS.find((l) => l.value === v)?.label ?? v ?? "";

const AdminNotifications = () => {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("none");
  const [audience, setAudience] = useState("all");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [toDelete, setToDelete] = useState<{ id: string; title: string } | null>(null);

  const history = useQuery({
    queryKey: ["admin-announcements"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_list_announcements");
      if (error) throw error;
      return data ?? [];
    },
  });

  const publish = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("admin_publish_notification", {
        p_title: title.trim(),
        p_body: body.trim(),
        p_link: link === "none" ? null : link,
        p_audience: audience,
      });
      if (error) throw error;
      return data?.[0]?.recipients ?? 0;
    },
    onSuccess: (count) => {
      setConfirmOpen(false);
      setTitle("");
      setBody("");
      setLink("none");
      setAudience("all");
      qc.invalidateQueries({ queryKey: ["admin-announcements"] });
      // Envoi immédiat sur les téléphones (la tâche planifiée prend le relais sinon)
      void flushPushQueue();
      if (count === 0) toast.info("Annonce publiée, mais aucune famille ne correspond à ce public.");
      else toast.success(`Annonce publiée pour ${count} famille${count > 1 ? "s" : ""}.`);
    },
    onError: (e: Error) => {
      setConfirmOpen(false);
      toast.error(e.message || "La publication a échoué.");
    },
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("admin_delete_announcement", { p_announcement_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      setToDelete(null);
      qc.invalidateQueries({ queryKey: ["admin-announcements"] });
      toast.success("Annonce retirée de l'espace des familles.");
    },
    onError: (e: Error) => {
      setToDelete(null);
      toast.error(e.message || "Impossible de retirer l'annonce.");
    },
  });

  const titleOk = title.trim().length >= 3;
  const bodyOk = body.trim().length >= 3;
  const canPublish = titleOk && bodyOk && !publish.isPending;
  const rows = history.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        icon={Megaphone}
        title="Notifications aux familles"
        description="Rédigez un message et publiez-le : il apparaît dans l'onglet Notifications de l'espace familles et sur les téléphones des familles qui ont activé les notifications. Aucun email n'est envoyé."
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        {/* Rédaction */}
        <Card>
          <CardHeader>
            <CardTitle>Nouvelle notification</CardTitle>
            <CardDescription>Les familles la verront dès leur prochaine visite.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (canPublish) setConfirmOpen(true);
              }}
            >
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <Label htmlFor="n-title">Titre</Label>
                  <span className="text-xs tabular-nums text-muted-foreground">{title.length}/{TITLE_MAX}</span>
                </div>
                <Input
                  id="n-title"
                  value={title}
                  maxLength={TITLE_MAX}
                  placeholder="Ex. Inscriptions des vacances d'hiver ouvertes"
                  onChange={(e) => setTitle(e.target.value)}
                  enterKeyHint="next"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <Label htmlFor="n-body">Message</Label>
                  <span className="text-xs tabular-nums text-muted-foreground">{body.length}/{BODY_MAX}</span>
                </div>
                <Textarea
                  id="n-body"
                  value={body}
                  maxLength={BODY_MAX}
                  rows={6}
                  placeholder="Ex. Les réservations pour les vacances d'hiver sont ouvertes jusqu'au 30 janvier."
                  onChange={(e) => setBody(e.target.value)}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="n-audience">Destinataires</Label>
                  <Select value={audience} onValueChange={setAudience}>
                    <SelectTrigger id="n-audience"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {AUDIENCES.map((a) => <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="n-link">Bouton « Voir » vers</Label>
                  <Select value={link} onValueChange={setLink}>
                    <SelectTrigger id="n-link"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {LINKS.map((l) => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
                {(title || body) && (
                  <Button type="button" variant="ghost" onClick={() => { setTitle(""); setBody(""); setLink("none"); setAudience("all"); }}>
                    Effacer
                  </Button>
                )}
                <Button type="submit" disabled={!canPublish}>
                  <Send aria-hidden="true" />
                  Publier
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Aperçu */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Aperçu</CardTitle>
            <CardDescription>Ce que verront les familles.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-xl border border-primary-light/60 bg-primary-subtle/50 p-4">
              <div className="flex items-start gap-3">
                <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className={titleOk ? "font-bold" : "font-bold text-muted-foreground"}>
                    {title.trim() || "Titre de la notification"}
                  </p>
                  <p className="mt-1 whitespace-pre-line break-words text-sm text-muted-foreground">
                    {body.trim() || "Le message apparaîtra ici."}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span>{format(new Date(), "d MMMM yyyy 'à' HH:mm", { locale: fr })}</span>
                    {link !== "none" && (
                      <span className="inline-flex items-center font-semibold text-primary-ink">
                        Voir <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Destinataires : <span className="font-semibold text-foreground">{AUDIENCES.find((a) => a.value === audience)?.label}</span>
              {link !== "none" && <> · Lien : <span className="font-semibold text-foreground">{linkLabel(link)}</span></>}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Historique */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <CardTitle>Notifications publiées</CardTitle>
          {rows.length > 0 && (
            <span className="rounded-md bg-primary-subtle px-1.5 text-xs font-semibold leading-5 text-primary-ink">{rows.length}</span>
          )}
        </CardHeader>
        <CardContent>
          {history.isLoading ? (
            <LoadingState rows={3} />
          ) : history.isError ? (
            <ErrorState
              description="L'historique n'a pas pu être chargé. Si la page vient d'être ajoutée, vérifiez que la mise à jour de la base de données a bien été appliquée."
              onRetry={() => history.refetch()}
            />
          ) : rows.length === 0 ? (
            <EmptyState compact icon={Bell} title="Aucune notification publiée" description="Les notifications que vous publiez apparaîtront ici." />
          ) : (
            <div className="-mx-4 overflow-x-auto md:-mx-5">
              <Table className="min-w-[640px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4 md:pl-5">Date</TableHead>
                    <TableHead>Notification</TableHead>
                    <TableHead>Destinataires</TableHead>
                    <TableHead>Lues</TableHead>
                    <TableHead className="pr-4 text-right md:pr-5">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => {
                    const pct = r.recipients > 0 ? Math.round((r.read_count / r.recipients) * 100) : 0;
                    return (
                      <TableRow key={r.announcement_id}>
                        <TableCell className="whitespace-nowrap pl-4 align-top text-foreground-secondary md:pl-5">
                          {format(new Date(r.created_at), "d MMM yyyy, HH:mm", { locale: fr })}
                        </TableCell>
                        <TableCell className="max-w-[360px] align-top">
                          <p className="font-semibold text-foreground">{r.title}</p>
                          <p className="line-clamp-2 text-xs text-muted-foreground">{r.body}</p>
                          {r.link && <p className="mt-0.5 text-xs text-primary-ink">Lien : {linkLabel(r.link)}</p>}
                        </TableCell>
                        <TableCell className="align-top">
                          <span className="whitespace-nowrap">{audienceLabel(r.audience)}</span>
                          <span className="block text-xs text-muted-foreground">{r.recipients} famille{r.recipients > 1 ? "s" : ""}</span>
                        </TableCell>
                        <TableCell className="align-top">
                          <span className="tabular-nums">{r.read_count}/{r.recipients}</span>
                          <span className="mt-1 block h-1.5 w-16 overflow-hidden rounded-full bg-surface" aria-hidden="true">
                            <span className="block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                          </span>
                        </TableCell>
                        <TableCell className="pr-4 text-right align-top md:pr-5">
                          <Button
                            variant="destructive"
                            size="sm"
                            className="px-2.5"
                            onClick={() => setToDelete({ id: r.announcement_id, title: r.title })}
                            aria-label={`Retirer la notification « ${r.title} »`}
                          >
                            <Trash2 aria-hidden="true" />
                            <span className="hidden sm:inline">Retirer</span>
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Confirmation de publication */}
      <AlertDialog open={confirmOpen} onOpenChange={(o) => !publish.isPending && setConfirmOpen(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Publier cette notification ?</AlertDialogTitle>
            <AlertDialogDescription>
              « {title.trim()} » sera envoyée à : {AUDIENCES.find((a) => a.value === audience)?.label.toLowerCase()}.
              Vous pourrez la retirer plus tard depuis l'historique.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={publish.isPending}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              disabled={publish.isPending}
              onClick={(e) => { e.preventDefault(); publish.mutate(); }}
            >
              {publish.isPending ? "Publication…" : "Publier"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmation de retrait */}
      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && !remove.isPending && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Retirer cette notification ?</AlertDialogTitle>
            <AlertDialogDescription>
              « {toDelete?.title} » disparaîtra de l'espace de toutes les familles qui l'ont reçue. Cette action est définitive.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              disabled={remove.isPending}
              className="border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => { e.preventDefault(); if (toDelete) remove.mutate(toDelete.id); }}
            >
              {remove.isPending ? "Retrait…" : "Retirer"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminNotifications;
