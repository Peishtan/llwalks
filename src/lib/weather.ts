import { Sun, Cloud, CloudRain, Snowflake } from 'lucide-react';
import type { AccidentType } from '@/lib/accident-types';

export const WEATHER_OPTIONS = [
  { value: 'sun', label: 'Sunny', Icon: Sun, color: '#D4943A' },
  { value: 'cloudy', label: 'Cloudy', Icon: Cloud, color: '#A1887F' },
  { value: 'rain', label: 'Rainy', Icon: CloudRain, color: '#5D4037' },
  { value: 'snow', label: 'Snowy', Icon: Snowflake, color: '#D7C4A5' },
] as const;

export type Weather = typeof WEATHER_OPTIONS[number]['value'];
export interface WalkLogData {
  weather: Weather;
  date: Date;
  didPee: boolean;
  didPoop: boolean;
  accident: boolean;
  accidentTypes?: AccidentType[];
  notes?: string;
}

// One log becomes a walk entry plus optional pee and poop entries.
// The indoor-accident mark goes on the pee/poop entries, or on the walk when neither was chosen.
export function walkLogEntries(data: WalkLogData) {
  const outcomes = [...(data.didPee ? ['pee' as const] : []), ...(data.didPoop ? ['poop' as const] : [])];
  const accidentTypes = data.accident ? data.accidentTypes ?? [] : [];
  return [
    { type: 'walk' as const, weather: data.weather, date: data.date, notes: data.notes, accident: data.accident && outcomes.length === 0, accidentTypes: data.accident && outcomes.length === 0 ? accidentTypes : [] },
    ...outcomes.map(type => ({ type, weather: data.weather, date: data.date, accident: data.accident, accidentTypes: data.accident ? accidentTypes : [] })),
  ];
}

export function isWeather(value: string): value is Weather {
  return WEATHER_OPTIONS.some(option => option.value === value);
}

export function getWeatherStats(activities: { activity_type: string; weather: string }[]) {
  const totalWalks = activities.filter(a => a.activity_type === 'walk').length;
  return WEATHER_OPTIONS.map(option => {
    const walks = activities.filter(a => a.activity_type === 'walk' && a.weather === option.value).length;
    const poops = activities.filter(a => a.activity_type === 'poop' && a.weather === option.value).length;
    return {
      ...option,
      walks,
      percent: totalWalks ? Math.round(walks / totalWalks * 100) : 0,
      // Logs record separate events, not a linked yes/no outcome for each walk.
      poopRate: walks >= 3 ? Math.round(poops / walks * 100) : null,
    };
  });
}
