import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const SCHEDULES = [
  { name: "ALSH Pîtres", first: "7h30/8h30", second: "16h15/18h30" },
  { name: "ALSH Le Manoir-sur-Seine", first: "7h30/8h30", second: "16h30/18h30" },
  { name: "ALSH Amfreville-sous-les-Monts", first: "7h30/8h30", second: "16h/18h30" },
];

export const HolidayScheduleTable = () => {
  return (
    <Accordion type="single" collapsible className="my-4 space-y-2">
      {SCHEDULES.map((schedule) => (
        <AccordionItem
          key={schedule.name}
          value={schedule.name}
          className="rounded-lg border bg-white px-4"
        >
          <AccordionTrigger className="text-left text-base font-semibold hover:no-underline">
            {schedule.name}
          </AccordionTrigger>
          <AccordionContent className="space-y-1 text-sm">
            <p><span className="font-semibold">1ère tranche :</span> {schedule.first}</p>
            <p><span className="font-semibold">2ème tranche :</span> {schedule.second}</p>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
};
