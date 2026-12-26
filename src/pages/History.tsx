import { hasAccidentOnDay, isOnCalendarDay } from '@/lib/accidents';
import { accidentTypeLabels, accidentTypesForRecord, type AccidentType } from '@/lib/accident-types';
import { type WalkLogData, WEATHER_OPTIONS, walkLogEntries } from '@/lib/weather';
import { useState, useMemo } from 'react';
import { useActivities } from '@/hooks/useActivities';
import { useProfile } from '@/hooks/useProfile';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/card';
import BottomNav from '@/components/BottomNav';
import LogWalkDialog from '@/components/LogWalkDialog';
import WeatherInsights from '@/components/WeatherInsights';
import AccidentSummary from '@/components/AccidentSummary';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, addMonths, subMonths } from 'date-fns';
import { toSeattleMonthStr, getSeattleNow } from '@/lib/timezone';
import { motion } from 'framer-motion';
import { PawPrint, Droplets, CalendarDays, ChevronLeft, ChevronRight, Trash2, AlertTriangle } from 'lucide-react';
import PoopIcon from '@/components/PoopIcon';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

const TYPE_ORDER = ['walk', 'pee', 'poop'];

const ActivityIcon = ({ type }: { type: string }) => {
  if (type === 'walk') return <PawPrint className="w-5 h-5 text-foreground" />;
  if (type === 'pee') return <Droplets className="w-5 h-5 text-foreground" />;
  return <PoopIcon className="w-5 h-5 text-foreground" />;
};

const History = () => {
  const { user } = useAuth();
  const { activities, logActivity } = useActivities();
  const { profile } = useProfile();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState<Date>(() => getSeattleNow());
  const [viewMonth, setViewMonth] = useState(() => getSeattleNow());
  const [showLogDialog, setShowLogDialog] = useState(false);
  
  const now = getSeattleNow();

  const calendarDays = useMemo(() => {
    const start = startOfMonth(viewMonth);
    const end = endOfMonth(viewMonth);
    return eachDayOfInterval({ start, end });
  }, [viewMonth.getMonth(), viewMonth.getFullYear()]);

  const dayActivities = useMemo(() => {
    if (!selectedDate) return [];
    return activities.filter(a => isOnCalendarDay(a.logged_at, selectedDate));
  }, [selectedDate, activities]);

  const consolidatedActivities = useMemo(() => {
    const grouped: Record<string, { type: string; count: number; weather: string[]; ids: string[]; notes: string[]; accidents: number; accidentTypes: AccidentType[] }> = {};
    dayActivities.forEach(a => {
      if (!grouped[a.activity_type]) {
        grouped[a.activity_type] = { type: a.activity_type, count: 0, weather: [], ids: [], notes: [], accidents: 0, accidentTypes: [] };
      }
      grouped[a.activity_type].count += 1;
      grouped[a.activity_type].ids.push(a.id);
      if (a.accident) {
        grouped[a.activity_type].accidents += 1;
        accidentTypesForRecord(a).forEach(type => {
          if (!grouped[a.activity_type].accidentTypes.includes(type)) grouped[a.activity_type].accidentTypes.push(type);
        });
      }
      if (!grouped[a.activity_type].weather.includes(a.weather)) {
        grouped[a.activity_type].weather.push(a.weather);
      }
      if (a.notes) {
        grouped[a.activity_type].notes.push(a.notes);
      }
    });
    return Object.values(grouped).sort(
      (a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type)
    );
  }, [dayActivities]);

  // Monthly stats for the viewed month
  const monthlyStats = useMemo(() => {
    const monthStr = format(viewMonth, 'yyyy-MM');
    const monthActs = activities.filter(a => toSeattleMonthStr(a.logged_at) === monthStr);
    return {
      walks: monthActs.filter(a => a.activity_type === 'walk').length,
      pees: monthActs.filter(a => a.activity_type === 'pee').length,
      poops: monthActs.filter(a => a.activity_type === 'poop').length,
    };
  }, [activities, viewMonth]);

  const getIconsForDay = (day: Date) => {
    const dayActs = activities.filter(a => isOnCalendarDay(a.logged_at, day));
    const types: string[] = [];
    if (dayActs.some(a => a.activity_type === 'walk')) types.push('walk');
    if (dayActs.some(a => a.activity_type === 'pee')) types.push('pee');
    if (dayActs.some(a => a.activity_type === 'poop')) types.push('poop');
    return types;
  };

  const handleDeleteType = async (ids: string[]) => {
    const { error } = await supabase.from('activity_log').delete().in('id', ids);
    if (error) {
      toast.error('Failed to delete');
    } else {
      toast.success('Deleted');
      queryClient.invalidateQueries({ queryKey: ['activities', user?.id] });
    }
  };

  const handleDeleteOne = async (ids: string[]) => {
    const { error } = await supabase.from('activity_log').delete().eq('id', ids[ids.length - 1]);
    if (error) {
      toast.error('Failed to delete');
    } else {
      toast.success('Removed one');
      queryClient.invalidateQueries({ queryKey: ['activities', user?.id] });
    }
  };

  const handleSubmitLog = (data: WalkLogData) => {
    walkLogEntries(data).forEach(entry => logActivity.mutate(entry));
    setShowLogDialog(false);
  };

  const canGoForward = viewMonth.getMonth() < now.getMonth() || viewMonth.getFullYear() < now.getFullYear();

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="sticky top-0 z-40 bg-background/90 backdrop-blur-sm border-b border-border">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-foreground" />
          <h1 className="text-xl font-display font-bold text-foreground">History</h1>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-4">
        {/* Monthly stats bar */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { icon: <PawPrint className="w-4 h-4" />, count: monthlyStats.walks, label: 'Walks' },
            { icon: <PoopIcon className="w-4 h-4" />, count: monthlyStats.poops, label: 'Poops' },
            { icon: <Droplets className="w-4 h-4" />, count: monthlyStats.pees, label: 'Pees' },
          ].map(stat => (
            <div key={stat.label} className="flex items-center gap-2 rounded-xl bg-card border border-border p-2.5">
              <span className="text-foreground">{stat.icon}</span>
              <div>
                <p className="text-lg font-display font-bold text-foreground leading-tight">{stat.count}</p>
                <p className="text-[10px] font-display text-muted-foreground">{stat.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Calendar */}
        <Card className="border-2 border-border bg-card">
          <CardContent className="p-2 sm:p-4">
            <div className="flex items-center justify-between mb-3">
              <Button variant="ghost" size="sm" onClick={() => setViewMonth(prev => subMonths(prev, 1))} className="p-1">
                <ChevronLeft className="w-5 h-5 text-foreground" />
              </Button>
              <h2 className="font-display font-bold text-foreground">
                {format(viewMonth, 'MMMM yyyy')}
              </h2>
              <Button variant="ghost" size="sm" onClick={() => setViewMonth(prev => addMonths(prev, 1))} disabled={!canGoForward} className="p-1">
                <ChevronRight className="w-5 h-5" style={{ color: canGoForward ? undefined : 'hsl(var(--border))' }} />
              </Button>
            </div>

            <div className="grid grid-cols-7 gap-0.5 sm:gap-1 text-center">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                <span key={i} className="text-xs font-display font-bold py-1 text-muted-foreground">{d}</span>
              ))}
              {Array.from({ length: calendarDays[0].getDay() }).map((_, i) => (
                <div key={`empty-${i}`} />
              ))}
              {calendarDays.map(day => {
                const types = getIconsForDay(day);
                const isSelected = selectedDate && isSameDay(day, selectedDate);
                const isToday = isSameDay(day, now);
                const hasAccident = hasAccidentOnDay(activities, day);

                return (
                  <button
                    key={day.toISOString()}
                    onClick={() => setSelectedDate(day)}
                    aria-label={`${format(day, 'MMMM d')}${hasAccident ? ', accident logged' : ''}`}
                    aria-pressed={!!isSelected}
                    className="relative p-1 rounded-lg text-xs font-bold transition-colors min-h-[44px] flex flex-col items-center justify-center gap-0.5"
                    style={{
                      background: isSelected ? 'hsl(25 30% 35%)' : isToday ? 'hsl(var(--muted))' : 'transparent',
                      color: isSelected ? 'hsl(var(--primary-foreground))' : 'hsl(var(--foreground))',
                    }}
                  >
                    {hasAccident && (
                      <AlertTriangle
                        data-testid="accident-marker"
                        aria-hidden="true"
                        className="absolute top-0.5 right-0.5 w-3 h-3"
                        fill="#D4943A"
                        stroke={isSelected ? '#FFF8F0' : '#3E2723'}
                        strokeWidth={2}
                      />
                    )}
                    <span>{day.getDate()}</span>
                    {types.length > 0 && (
                      <span className="flex gap-px">
                        {types.map(t => (
                          <span
                            key={t}
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ background: isSelected ? 'hsl(var(--primary-foreground))' : 'hsl(var(--foreground))' }}
                          />
                        ))}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 flex items-center justify-center gap-1 text-[11px] font-display text-muted-foreground">
              <AlertTriangle className="w-3 h-3" fill="#D4943A" stroke="#3E2723" strokeWidth={2} aria-hidden="true" />
              Accident day
            </p>
          </CardContent>
        </Card>

        {/* Log a Walk button */}
        <motion.div whileTap={{ scale: user ? 0.97 : 1 }}>
          <Button
            onClick={() => user ? setShowLogDialog(true) : navigate('/auth')}
            className="w-full h-14 rounded-2xl text-lg font-display font-bold shadow-lg"
            style={{ background: '#8D6E63', color: '#FFF8F0' }}
          >
            <PawPrint className="w-5 h-5 mr-2" />
            {user ? 'Log a Walk' : 'Login to Log'}
          </Button>
        </motion.div>

        {/* Day detail */}
        {selectedDate && (
          <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="border-2 border-border bg-card">
              <CardContent className="p-4">
                <h3 className="font-display font-bold mb-2 text-foreground">{format(selectedDate, 'EEEE, MMM d')}</h3>
                {consolidatedActivities.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No activities logged.</p>
                ) : (
                  <div className="space-y-2">
                    {consolidatedActivities.map(item => (
                      <div key={item.type} className="rounded-xl p-2 bg-muted">
                        <div className="flex items-center gap-3 text-sm">
                          <ActivityIcon type={item.type} />
                          <div className="flex-1">
                            <span className="font-semibold capitalize text-foreground">
                              {item.type}
                              {item.count > 1 && (
                                <span className="ml-1 font-normal text-muted-foreground">×{item.count}</span>
                              )}
                            </span>
                            {item.accidents > 0 && (
                              <span className="ml-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold align-middle" style={{ background: '#F5E6D0', color: '#5D4037', border: '1px solid #D4943A' }}>
                                <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                                Accident{item.accidents > 1 ? ` ×${item.accidents}` : ''}
                                {accidentTypeLabels(item.accidentTypes).length > 0 && `: ${accidentTypeLabels(item.accidentTypes).join(', ')}`}
                              </span>
                            )}
                          </div>
                          <span className="flex gap-1 mr-1">
                            {WEATHER_OPTIONS.filter(option => item.weather.includes(option.value)).map(({ value, label, Icon }) => (
                              <Icon key={value} className="w-3.5 h-3.5 text-foreground" role="img" aria-label={label} />
                            ))}
                          </span>
                          {user && (
                            item.count > 1 ? (
                              <div className="flex gap-1">
                                <button
                                  onClick={() => handleDeleteOne(item.ids)}
                                  className="p-1 rounded-lg hover:bg-destructive/10 transition-colors"
                                  title="Remove one"
                                >
                                  <span className="text-[10px] font-bold text-muted-foreground">−1</span>
                                </button>
                                <button
                                  onClick={() => handleDeleteType(item.ids)}
                                  className="p-1 rounded-lg hover:bg-destructive/10 transition-colors"
                                  title="Delete all"
                                >
                                  <Trash2 className="w-3.5 h-3.5 text-muted-foreground" />
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => handleDeleteType(item.ids)}
                                className="p-1 rounded-lg hover:bg-destructive/10 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-muted-foreground" />
                              </button>
                            )
                          )}
                        </div>
                        {item.notes.length > 0 && (
                          <div className="mt-2 pl-8 text-xs text-muted-foreground">
                            {item.notes.map((note, i) => (
                              <p key={i} className="italic">"{note}"</p>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* AI accident patterns for the viewed month */}
        <AccidentSummary
          key={format(viewMonth, 'yyyy-MM')}
          activities={activities}
          month={format(viewMonth, 'yyyy-MM')}
          monthLabel={format(viewMonth, 'MMMM yyyy')}
          signedIn={!!user}
        />

        {/* Weather Insights */}
        <WeatherInsights activities={activities} />
      </div>

      <LogWalkDialog
        open={showLogDialog}
        onOpenChange={setShowLogDialog}
        onSubmit={handleSubmitLog}
        isPending={logActivity.isPending}
      />

      <BottomNav />
    </div>
  );
};

export default History;
