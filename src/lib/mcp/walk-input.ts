import { z } from "zod";

export const WEATHER_VALUES = ["sun", "cloudy", "rain", "snow"] as const;

export function seattleDay(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: string) => parts.find(p => p.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

// Same rules as the key-based REST API: one weather, optional outcomes, Seattle dates, no future dates.
export function walkInputShape(now: () => Date = () => new Date()) {
  return {
    weather: z.enum(WEATHER_VALUES).describe("Weather during the walk. Exactly one of sun, cloudy, rain or snow."),
    peed: z.boolean().optional().describe("True if LL peed on this walk. Defaults to false."),
    pooped: z.boolean().optional().describe("True if LL pooped on this walk. Defaults to false."),
    accident: z.boolean().optional().describe("True if this was an indoor accident (for example LL pooped or peed inside). Marks the pee/poop entries, or the walk entry when neither is set. Defaults to false."),
    notes: z.string().max(1000).optional().describe("Optional note about the walk, up to 1,000 characters."),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine(value => {
      const parsed = new Date(`${value}T12:00:00Z`);
      return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value && value >= "0001-01-01";
    }, "Choose a real calendar date").refine(value => value <= seattleDay(now()), "Future dates are not allowed").optional()
      .describe("Optional Seattle calendar date as YYYY-MM-DD, saved as noon Seattle time. Omit to use the current time. Future dates are rejected."),
  };
}
