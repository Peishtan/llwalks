import { useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Flame, PawPrint } from 'lucide-react';
import { toSeattleDateStr, getSeattleTodayStr } from '@/lib/timezone';
import { getWeatherStats } from '@/lib/weather';
import PoopIcon from '@/components/PoopIcon';
import { motion } from 'framer-motion';

interface Activity {
  activity_type: string;
  weather: string;
  logged_at: string;
}

const WeatherInsights = ({ activities }: { activities: Activity[] }) => {
  const insights = useMemo(() => {
    const walks = activities.filter(a => a.activity_type === 'walk');
    const sortedDates = Array.from(new Set(walks.map(a => toSeattleDateStr(a.logged_at)))).sort().reverse();
    let streak = 0;
    const todayStr = getSeattleTodayStr();
    for (let i = 0; i < sortedDates.length; i++) {
      const expected = new Date(todayStr + 'T12:00:00Z');
      expected.setUTCDate(expected.getUTCDate() - i);
      if (sortedDates[i] !== expected.toISOString().split('T')[0]) break;
      streak++;
    }
    return { totalWalks: walks.length, weather: getWeatherStats(activities), streak };
  }, [activities]);

  if (insights.totalWalks === 0) return null;
  const sunny = insights.weather.find(option => option.value === 'sun');
  const rainy = insights.weather.find(option => option.value === 'rain');

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
      {insights.streak > 0 && (
        <Card className="border-2 border-border bg-card">
          <CardContent className="p-3 flex items-center gap-3">
            <Flame className="w-6 h-6 text-foreground" />
            <div>
              <p className="font-display font-bold text-foreground text-lg leading-tight">{insights.streak}-day streak!</p>
              <p className="text-xs text-muted-foreground font-display">Keep it going <PawPrint className="w-3 h-3 inline text-foreground" /></p>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="border-2 border-border bg-card">
        <CardContent className="p-4 space-y-3">
          <h3 className="font-display font-bold text-foreground text-sm">Walks by Weather</h3>
          <p className="text-xs text-muted-foreground">All logged walks</p>
          <div className="flex rounded-full overflow-hidden h-6 bg-muted" aria-hidden="true">
            {insights.weather.filter(option => option.walks > 0).map(option => (
              <div key={option.value} style={{ flex: option.walks, background: option.color }} />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {insights.weather.map(({ value, label, Icon, walks, percent }) => (
              <div key={value} className="text-xs font-display text-foreground flex items-start gap-2">
                <Icon className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div><p className="font-bold">{label}</p><p className="text-muted-foreground">{walks} {walks === 1 ? 'walk' : 'walks'} · {percent}%</p></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="border-2 border-border bg-card">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2">
            <PoopIcon className="w-5 h-5 text-foreground" />
            <h3 className="font-display font-bold text-foreground text-sm">Poop vs Weather</h3>
          </div>
          <p className="text-xs text-muted-foreground">Poop events per 100 walks, by weather. Separate logs show frequency, not the chance of pooping on a particular walk.</p>
          <div className="grid grid-cols-2 gap-3">
            {insights.weather.map(({ value, label, Icon, walks, poopRate }) => (
              <div key={value} className="rounded-xl p-3 bg-muted text-center">
                <Icon className="w-4 h-4 mx-auto text-foreground" aria-hidden="true" />
                <p className="text-xs font-display font-bold text-foreground mt-1">{label}</p>
                {poopRate === null ? (
                  <p className="text-xs text-muted-foreground mt-2">Not enough data</p>
                ) : (
                  <p className="text-xl font-display font-bold text-foreground mt-1">{poopRate}<span className="text-xs font-normal"> / 100</span></p>
                )}
                <p className="text-[10px] text-muted-foreground font-display mt-1">{walks} {walks === 1 ? 'walk' : 'walks'}{poopRate === null ? ' · need 3' : ''}</p>
              </div>
            ))}
          </div>
          {sunny.poopRate !== null && rainy.poopRate !== null && rainy.poopRate < sunny.poopRate && (
            <p className="text-xs text-muted-foreground font-display italic text-center">
              Rainy walks have {sunny.poopRate - rainy.poopRate} fewer poop events per 100 walks than sunny walks.
            </p>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};

export default WeatherInsights;
