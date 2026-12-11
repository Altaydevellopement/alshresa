import { useEffect, useMemo, useRef, useState } from "react";
import { nanoid } from "nanoid";
import { AlertTriangle, ListChecks, Loader2, Plus, Ticket, Trash2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { bookShow, DuplicateBookingError, type SpectatorInput } from "@/lib/festival/api";
import { errorMessage, FESTIVAL_CITIES, matchFestivalCity, nameKey, plural } from "@/lib/festival/format";

export interface BookingShow {
  id: string;
  title: string;
  remaining: number;
  max_per_reservation: number;
}

/** Personne de la famille proposée dans la liste déroulante */
export interface FamilyPerson {
  key: string;
  first_name: string;
  last_name: string;
  kind: "adult" | "child";
  child_id?: string | null;
}

export interface BookingSuccess {
  reservation_number: string;
  remaining: number;
  email: string;
  spectators: SpectatorInput[];
}

interface BookingFormProps {
  show: BookingShow;
  mode: "public" | "family" | "admin";
  defaults?: { first_name?: string; last_name?: string; email?: string; city?: string };
  people?: FamilyPerson[];
  onSuccess: (result: BookingSuccess) => void;
  onCancel?: () => void;
}

/** Valeur de la liste déroulante « Autre nom » : saisie libre du prénom et du nom */
const MANUAL = "manual";
/** Aucune personne encore choisie dans la liste déroulante */
const UNCHOSEN = "";
const CITY_KEY = "festival-last-city";
const OTHER_CITY = "other";

interface Row {
  id: string;
  person: string;
  first_name: string;
  last_name: string;
  kind: "adult" | "child" | "";
}

const emptyRow = (person: string = MANUAL): Row => ({ id: nanoid(6), person, first_name: "", last_name: "", kind: "" });
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const INPUT = "h-9 rounded-md px-2.5 text-[14px] md:h-8 md:text-[13px]";

/** Formulaire de réservation (visiteurs, familles connectées et accueil). */
export const BookingForm = ({ show, mode, defaults, people = [], onSuccess, onCancel }: BookingFormProps) => {
  const initialCity = (defaults?.city ?? (mode !== "admin" ? localStorage.getItem(CITY_KEY) ?? "" : "")).trim();
  const [contact, setContact] = useState(() => ({
    first_name: defaults?.first_name ?? "",
    last_name: defaults?.last_name ?? "",
    email: defaults?.email ?? "",
    city: matchFestivalCity(initialCity) ?? initialCity,
  }));
  // Commune choisie dans la liste : l'une des communes, « autre » (saisie libre) ou rien
  const [cityChoice, setCityChoice] = useState<string>(() =>
    !initialCity ? "" : matchFestivalCity(initialCity) ?? OTHER_CITY,
  );
  const otherCityRef = useRef<HTMLInputElement>(null);
  const focusOtherCity = useRef(false);
  const chooseCity = (value: string) => {
    focusOtherCity.current = value === OTHER_CITY;
    setCityChoice(value);
    setContact((c) => ({ ...c, city: value === OTHER_CITY ? (matchFestivalCity(c.city) ? "" : c.city) : value }));
  };
  // Familles connectées : chaque spectateur se choisit dans la liste de la famille, ou « Autre nom »
  const useList = mode === "family" && people.length > 0;
  // Spectateur 1 : la personne qui réserve, « Adulte » par défaut (les spectateurs suivants restent vides)
  const [rows, setRows] = useState<Row[]>(() => {
    const parent = useList ? people.find((p) => p.kind === "adult") : undefined;
    if (parent) {
      return [{ id: nanoid(6), person: parent.key, first_name: parent.first_name, last_name: parent.last_name, kind: "adult" }];
    }
    return [{ ...emptyRow(MANUAL), first_name: defaults?.first_name ?? "", last_name: defaults?.last_name ?? "", kind: "adult" }];
  });
  // Ligne du spectateur 1 recopiée depuis « Vos coordonnées » tant que la personne n'y a pas saisi un autre nom
  const linkedRowId = useRef(rows[0].id);
  const setContactName = (field: "first_name" | "last_name", value: string) => {
    const prev = contact;
    const next = { ...prev, [field]: value };
    setContact((c) => ({ ...c, [field]: value }));
    setRows((rs) =>
      rs.map((r) =>
        r.id === linkedRowId.current && r.person === MANUAL && r.first_name === prev.first_name && r.last_name === prev.last_name
          ? { ...r, first_name: next.first_name, last_name: next.last_name }
          : r,
      ),
    );
  };
  const focusFirstName = useRef<string | null>(null);
  // Pseudo : proposé quand une réservation existe déjà au même nom, prénom et commune
  const [nickname, setNickname] = useState("");
  const [duplicate, setDuplicate] = useState<{ key: string; nickname: string } | null>(null);
  const [retried, setRetried] = useState(false);
  const duplicateRef = useRef<HTMLDivElement>(null);
  const nicknameRef = useRef<HTMLInputElement>(null);
  const [honeypot, setHoneypot] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxSeats = Math.max(0, mode === "admin" ? show.remaining : Math.min(show.max_per_reservation, show.remaining));
  const peopleByKey = useMemo(() => new Map(people.map((p) => [p.key, p])), [people]);

  const updateRow = (id: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const choosePerson = (id: string, key: string) => {
    if (key === MANUAL || key === UNCHOSEN) {
      // « Autre nom » : la liste laisse la place aux champs Prénom et Nom
      focusFirstName.current = key === MANUAL ? id : null;
      updateRow(id, { person: key, first_name: "", last_name: "", kind: "" });
      return;
    }
    const p = peopleByKey.get(key);
    if (p) updateRow(id, { person: key, first_name: p.first_name, last_name: p.last_name, kind: p.kind });
  };

  const identityKey = [contact.first_name, contact.last_name, contact.city].map(nameKey).join("|");
  // Le message disparaît si la personne corrige son nom, son prénom ou sa commune
  const activeDuplicate = duplicate && duplicate.key === identityKey ? duplicate : null;
  const showNickname = !!activeDuplicate || nickname.trim() !== "";
  const nicknameError =
    activeDuplicate && nameKey(nickname) === nameKey(activeDuplicate.nickname)
      ? activeDuplicate.nickname
        ? "Ce pseudo est déjà utilisé : choisissez-en un autre"
        : "Ajoutez un pseudo pour vous distinguer"
      : null;

  useEffect(() => {
    if (!duplicate) return;
    duplicateRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    nicknameRef.current?.focus({ preventScroll: true });
  }, [duplicate]);

  const contactErrors = {
    first_name: !contact.first_name.trim() ? "Prénom requis" : null,
    last_name: !contact.last_name.trim() ? "Nom requis" : null,
    email: !EMAIL_RE.test(contact.email.trim()) ? "Adresse email valide requise" : null,
    city: !cityChoice ? "Choisissez votre commune" : !contact.city.trim() ? "Indiquez le nom de votre commune" : null,
  };
  const rowError = (r: Row) =>
    r.person === UNCHOSEN
      ? "Choisissez une personne dans la liste, ou « Autre nom »"
      : !r.first_name.trim() || !r.last_name.trim()
        ? "Nom et prénom requis"
        : !r.kind
          ? "Adulte ou enfant ?"
          : null;
  const hasErrors = Object.values(contactErrors).some(Boolean) || !!nicknameError || rows.some((r) => rowError(r));

  const submit = async () => {
    setSubmitted(true);
    setError(null);
    if (activeDuplicate) setRetried(true);
    if (hasErrors || rows.length === 0) return;
    if (honeypot) return; // robot
    if (rows.length > maxSeats) {
      setError(`Il reste ${plural(maxSeats, "place")} réservable${maxSeats > 1 ? "s" : ""}.`);
      return;
    }
    setSending(true);
    try {
      const spectators: SpectatorInput[] = rows.map((r) => ({
        first_name: r.first_name,
        last_name: r.last_name,
        kind: r.kind as "adult" | "child",
        child_id: r.person !== MANUAL ? peopleByKey.get(r.person)?.child_id ?? null : null,
      }));
      const res = await bookShow({ showId: show.id, contact: { ...contact, nickname }, spectators });
      if (mode !== "admin") localStorage.setItem(CITY_KEY, contact.city.trim());
      onSuccess({ reservation_number: res.reservation_number, remaining: res.remaining, email: contact.email.trim(), spectators });
    } catch (e) {
      if (e instanceof DuplicateBookingError) {
        setDuplicate({ key: identityKey, nickname: nickname.trim() });
        setRetried(false);
        return;
      }
      setError(errorMessage(e, "La réservation n'a pas pu être enregistrée."));
    } finally {
      setSending(false);
    }
  };

  const err = (msg: string | null) =>
    submitted && msg ? <p className="text-[12px] text-destructive" role="alert">{msg}</p> : null;

  const usedPeople = new Set(rows.map((r) => r.person).filter((k) => k !== MANUAL && k !== UNCHOSEN));

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {/* Piège à robots : champ invisible pour les humains */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Site web
          <input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
        </label>
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-[13px] font-bold">{mode === "admin" ? "Personne qui réserve" : "Vos coordonnées"}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="bk-first" className="text-[12px] font-semibold">Prénom</Label>
            <Input id="bk-first" autoComplete="given-name" className={INPUT} value={contact.first_name} maxLength={100}
              onChange={(e) => setContactName("first_name", e.target.value)} />
            {err(contactErrors.first_name)}
          </div>
          <div className="space-y-1">
            <Label htmlFor="bk-last" className="text-[12px] font-semibold">Nom</Label>
            <Input id="bk-last" autoComplete="family-name" className={INPUT} value={contact.last_name} maxLength={100}
              onChange={(e) => setContactName("last_name", e.target.value)} />
            {err(contactErrors.last_name)}
          </div>
          <div className="space-y-1">
            <Label htmlFor="bk-email" className="text-[12px] font-semibold">Email</Label>
            <Input id="bk-email" type="email" inputMode="email" autoComplete="email" className={INPUT} value={contact.email} maxLength={254}
              onChange={(e) => setContact((c) => ({ ...c, email: e.target.value }))} />
            {err(contactErrors.email)}
          </div>
          <div className="space-y-1">
            <Label htmlFor="bk-city" className="text-[12px] font-semibold">Commune</Label>
            <Select value={cityChoice} onValueChange={chooseCity}>
              <SelectTrigger id="bk-city" className={cn(INPUT, "w-full")}>
                <SelectValue placeholder="Choisir une commune" />
              </SelectTrigger>
              <SelectContent
                onCloseAutoFocus={(e) => {
                  // « Autre commune » : placer directement le curseur dans le champ de saisie
                  if (focusOtherCity.current) {
                    e.preventDefault();
                    focusOtherCity.current = false;
                    otherCityRef.current?.focus();
                  }
                }}
              >
                {FESTIVAL_CITIES.map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
                <SelectItem value={OTHER_CITY}>Autre commune</SelectItem>
              </SelectContent>
            </Select>
            {cityChoice === OTHER_CITY && (
              <Input
                ref={otherCityRef}
                id="bk-city-other"
                aria-label="Nom de votre commune"
                placeholder="Nom de votre commune"
                autoComplete="address-level2"
                className={INPUT}
                value={contact.city}
                maxLength={120}
                onChange={(e) => setContact((c) => ({ ...c, city: e.target.value }))}
              />
            )}
            {err(contactErrors.city)}
          </div>
        </div>
      </fieldset>

      {showNickname && (
        <div
          ref={duplicateRef}
          role={activeDuplicate ? "alert" : undefined}
          className={cn(
            "space-y-2 rounded-md px-3 py-2.5 text-[13px]",
            activeDuplicate ? "border border-warning/30 bg-warning-soft" : "bg-surface/60",
          )}
        >
          {activeDuplicate && (
            <>
              <p className="flex items-start gap-1.5 font-semibold text-warning">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {activeDuplicate.nickname
                  ? `Le pseudo « ${activeDuplicate.nickname} » est déjà utilisé avec ce nom`
                  : mode === "admin"
                    ? "Une réservation existe déjà à ce nom pour ce spectacle"
                    : "Vous avez déjà une réservation à votre nom pour ce spectacle"}
              </p>
              <p className="text-foreground-secondary">
                {mode === "admin"
                  ? `Une réservation au nom de ${contact.first_name.trim()} ${contact.last_name.trim()} (${contact.city.trim()}) a déjà été enregistrée : la même personne ne peut pas réserver deux fois.`
                  : `Une réservation au nom de ${contact.first_name.trim()} ${contact.last_name.trim()} (${contact.city.trim()}) a déjà été effectuée : il n'est pas possible de réserver une deuxième fois. Pour modifier votre réservation, contactez le secrétariat.`}
              </p>
              <p className="text-foreground">
                {mode === "admin"
                  ? "S'il s'agit d'un homonyme (même nom et prénom dans la même commune), ajoutez un pseudo pour le distinguer, puis validez à nouveau."
                  : "Une autre personne de votre commune porte les mêmes nom et prénom que vous ? Ajoutez un pseudo pour vous distinguer, puis cliquez à nouveau sur « Réserver »."}
              </p>
            </>
          )}
          <div className="space-y-1 sm:max-w-xs">
            <Label htmlFor="bk-nickname" className="text-[12px] font-semibold">Pseudo</Label>
            <Input
              ref={nicknameRef}
              id="bk-nickname"
              className={cn(INPUT, "bg-card")}
              value={nickname}
              maxLength={50}
              placeholder="Ex. Jean du Moulin"
              onChange={(e) => setNickname(e.target.value)}
            />
            {retried && nicknameError ? (
              <p className="text-[12px] text-destructive" role="alert">{nicknameError}</p>
            ) : null}
          </div>
        </div>
      )}

      <fieldset className="space-y-2">
        <legend className="mb-1 flex w-full items-baseline justify-between gap-2 text-[13px] font-bold">
          Spectateurs
          <span className="text-[12px] font-normal text-muted-foreground">
            {rows.length} / {plural(maxSeats, "place")} maximum
          </span>
        </legend>
        {useList && (
          <p className="text-[12px] text-muted-foreground">
            Choisissez une personne de votre famille dans la liste (adulte ou enfant est indiqué automatiquement).
            Pour quelqu'un d'autre, choisissez « Autre nom » et saisissez son prénom et son nom.
          </p>
        )}

        <ul className="space-y-2">
          {rows.map((r, index) => {
            const fromList = r.person !== MANUAL;
            const showSelect = useList && r.person !== MANUAL;
            const kindToggle = (
              <div
                role="radiogroup"
                aria-label={`Adulte ou enfant, spectateur ${index + 1}`}
                className="inline-flex h-9 items-center rounded-md border border-border bg-card p-0.5 md:h-8"
              >
                {(["adult", "child"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={r.kind === k}
                    disabled={fromList}
                    onClick={() => updateRow(r.id, { kind: k })}
                    className={cn(
                      "h-full flex-1 rounded-[4px] px-2.5 text-[12px] font-semibold transition-colors disabled:cursor-not-allowed",
                      r.kind === k ? "bg-primary-pastel text-foreground shadow-xs ring-1 ring-inset ring-primary/40" : "text-foreground-secondary hover:bg-hover",
                      fromList && r.kind !== k && "opacity-50",
                    )}
                  >
                    {k === "adult" ? "Adulte" : "Enfant"}
                  </button>
                ))}
              </div>
            );
            return (
              <li key={r.id} className="rounded-md border border-border/80 bg-surface/30 p-2">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[12px] font-semibold text-foreground-secondary">
                    <UserRound className="h-3.5 w-3.5" aria-hidden="true" /> Spectateur {index + 1}
                  </span>
                  <span className="flex items-center gap-1">
                    {useList && r.person === MANUAL && (
                      <button
                        type="button"
                        onClick={() => choosePerson(r.id, UNCHOSEN)}
                        className="inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-[12px] text-link hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={`Choisir le spectateur ${index + 1} dans la liste de la famille`}
                      >
                        <ListChecks className="h-3.5 w-3.5" aria-hidden="true" /> Liste de la famille
                      </button>
                    )}
                    {rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}
                        className="inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-[12px] text-destructive hover:bg-destructive-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={`Retirer le spectateur ${index + 1}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Retirer
                      </button>
                    )}
                  </span>
                </div>
                {showSelect ? (
                  <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                    <Select value={r.person} onValueChange={(v) => choosePerson(r.id, v)}>
                      <SelectTrigger className={cn(INPUT, "w-full")} aria-label={`Personne pour le spectateur ${index + 1}`}>
                        <SelectValue placeholder="Choisir une personne" />
                      </SelectTrigger>
                      <SelectContent
                        onCloseAutoFocus={(e) => {
                          // « Autre nom » : placer le curseur dans le champ Prénom
                          if (focusFirstName.current === r.id) {
                            e.preventDefault();
                            focusFirstName.current = null;
                            document.getElementById(`sp-first-${r.id}`)?.focus();
                          }
                        }}
                      >
                        {people.map((p) => (
                          <SelectItem key={p.key} value={p.key} disabled={usedPeople.has(p.key) && r.person !== p.key}>
                            {p.first_name} {p.last_name} · {p.kind === "child" ? "Enfant" : "Adulte"}
                          </SelectItem>
                        ))}
                        <SelectSeparator />
                        <SelectItem value={MANUAL}>Autre nom</SelectItem>
                      </SelectContent>
                    </Select>
                    {kindToggle}
                  </div>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <Input
                      id={`sp-first-${r.id}`}
                      aria-label={`Prénom du spectateur ${index + 1}`}
                      placeholder="Prénom"
                      className={INPUT}
                      value={r.first_name}
                      maxLength={100}
                      onChange={(e) => updateRow(r.id, { first_name: e.target.value })}
                    />
                    <Input
                      aria-label={`Nom du spectateur ${index + 1}`}
                      placeholder="Nom"
                      className={INPUT}
                      value={r.last_name}
                      maxLength={100}
                      onChange={(e) => updateRow(r.id, { last_name: e.target.value })}
                    />
                    {kindToggle}
                  </div>
                )}
                {err(rowError(r))}
              </li>
            );
          })}
        </ul>

        <Button
          type="button"
          variant="outline"
          className="h-8 rounded-md px-2.5 text-[13px] md:h-8"
          disabled={rows.length >= maxSeats}
          onClick={() => setRows((rs) => [...rs, emptyRow(useList ? UNCHOSEN : MANUAL)])}
        >
          <Plus aria-hidden="true" /> Ajouter un spectateur
        </Button>
      </fieldset>

      {mode !== "admin" && (
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          Vos informations servent uniquement à gérer cette réservation et à vous prévenir en cas de changement
          (par exemple une annulation). Elles ne sont jamais publiées ni transmises à des tiers.
        </p>
      )}

      {error && (
        <p className="rounded-md bg-destructive-soft px-3 py-2 text-[13px] font-semibold text-destructive" role="alert">{error}</p>
      )}

      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
        {onCancel && (
          <Button type="button" variant="ghost" className="h-9 rounded-md px-3 text-[13px] md:h-8" onClick={onCancel} disabled={sending}>
            Annuler
          </Button>
        )}
        <Button type="submit" className="h-9 rounded-md px-3 text-[13px] md:h-8" disabled={sending || maxSeats === 0}>
          {sending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Ticket aria-hidden="true" />}
          {sending ? "Réservation…" : `Réserver ${plural(rows.length, "place")}`}
        </Button>
      </div>
    </form>
  );
};
