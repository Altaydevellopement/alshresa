import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const HOLIDAY_NOTE =
  "Les maternels sont accueillis à Pitres et les élémentaires au Manoir sur Seine";

const CENTERS = [
  {
    name: "ALSH Pîtres",
    addresses: [["4, place de la Fraternité", "27590 Pitres"]],
    phones: ["02.32.68.32.10"],
    schoolDays: "7h30/8h30 · 11h45/13h30 · 16h15/18h30",
    wednesday: "7h30/18h30",
    holidays: true,
  },
  {
    name: "ALSH Le Manoir-sur-Seine",
    addresses: [
      ["7, boulevard de la Seine", "27460 Le Manoir sur Seine"],
      ["« Le petit monde de Casimir »", "4, rue Ile de France", "27460 Le manoir sur Seine"],
    ],
    phones: ["02.32.68.20.80", "02.32.49.91.17"],
    schoolDays: "7h30/8h30 · 11h30/13h30 · 16h30/18h30",
    wednesday: "7h30/18h30",
    holidays: true,
  },
  {
    name: "ALSH Amfreville-sous-les-Monts",
    addresses: [["Ecole maternelle", "1, place René Raban", "27380 Amfreville sous les Monts"]],
    phones: ["02.32.68.32.10"],
    schoolDays: "7h30/8h30 · 16h/18h30",
    wednesday: null,
    holidays: false,
  },
];

export const LocationsTable = () => {
  return (
    <div className="mb-6">
      <Accordion type="single" collapsible className="space-y-2">
        {CENTERS.map((center) => (
          <AccordionItem
            key={center.name}
            value={center.name}
            className="rounded-lg border bg-white px-4"
          >
            <AccordionTrigger className="text-left text-base font-semibold hover:no-underline">
              {center.name}
            </AccordionTrigger>
            <AccordionContent className="space-y-4 text-sm">
              <div>
                <p className="font-semibold">Adresse</p>
                {center.addresses.map((lines) => (
                  <p key={lines[0]} className="mb-2 last:mb-0">
                    {lines.map((line) => (
                      <span key={line} className="block">{line}</span>
                    ))}
                  </p>
                ))}
              </div>
              <div>
                <p className="font-semibold">Téléphone</p>
                {center.phones.map((phone) => (
                  <a
                    key={phone}
                    href={`tel:${phone.replace(/\./g, "")}`}
                    className="block py-1 text-primary underline"
                  >
                    {phone}
                  </a>
                ))}
              </div>
              <div>
                <p className="font-semibold">Hors vacances scolaires</p>
                <p>Lundi, mardi, jeudi, vendredi</p>
                <p>{center.schoolDays}</p>
                {center.wednesday && <p className="mt-2">Mercredi {center.wednesday}</p>}
              </div>
              {center.holidays && (
                <div>
                  <p className="font-semibold">Pendant les vacances scolaires</p>
                  <p>Du lundi au vendredi de 7h30 à 18h30</p>
                  <p className="mt-2">{HOLIDAY_NOTE}</p>
                </div>
              )}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      <div className="mt-3 rounded-lg border bg-white p-4 text-center text-sm">
        <p className="font-semibold">Mail</p>
        {["direction@e2rives.fr", "accueil@e2rives.fr"].map((mail) => (
          <a key={mail} href={`mailto:${mail}`} className="block py-1 text-primary underline">
            {mail}
          </a>
        ))}
      </div>
    </div>
  );
};
