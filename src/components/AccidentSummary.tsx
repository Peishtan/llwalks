import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { AlertTriangle, Loader2, Sparkles } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { ACCIDENT_TYPE_OPTIONS, type AccidentTypeFilter } from '@/lib/accident-types';
import { accidentSummaryState, filterAccidentRecords, monthAccidentRecords, monthAccidentTypeCounts, type AccidentRecord } from '@/lib/accident-summary';

interface Pattern {
  title: string;
  explanation: string;
}

interface SummaryResult {
  status: 'none' | 'too_few' | 'ready';
  accidents: number;
  patterns?: Pattern[];
}

interface Props {
  activities: AccidentRecord[];
  /** Seattle month being viewed, "YYYY-MM". */
  month: string;
  monthLabel: string;
  signedIn: boolean;
}

const FALLBACK_ERROR = 'The AI summary is unavailable right now. Please try again.';
const FILTER_OPTIONS: { value: AccidentTypeFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  ...ACCIDENT_TYPE_OPTIONS,
];

/** On-demand AI summary of one month's accident patterns. Render with key={month} so a month change clears it. */
const AccidentSummary = ({ activities, month, monthLabel, signedIn }: Props) => {
  const [selectedType, setSelectedType] = useState<AccidentTypeFilter>('all');
  const allRecords = monthAccidentRecords(activities, month);
  const records = filterAccidentRecords(allRecords, selectedType);
  const accidents = records.length;
  const typeCounts = monthAccidentTypeCounts(activities, month);
  const state = accidentSummaryState(accidents);

  const summary = useMutation({
    mutationFn: async (): Promise<SummaryResult> => {
      const { data, error } = await supabase.functions.invoke('accident-summary', {
        body: { month, ...(selectedType === 'all' ? {} : { accidentType: selectedType }) },
      });
      if (error) {
        const body = await (error as { context?: Response }).context?.json?.().catch(() => null);
        throw new Error(typeof body?.error === 'string' ? body.error : FALLBACK_ERROR);
      }
      if (!data || (data.status === 'ready' && !Array.isArray(data.patterns))) throw new Error(FALLBACK_ERROR);
      return data as SummaryResult;
    },
  });

  const result = state === 'ready' ? summary.data : undefined;
  const selectedLabel = selectedType === 'all' ? '' : selectedType;
  const chooseFilter = (next: AccidentTypeFilter) => {
    if (next === selectedType) return;
    setSelectedType(next);
    summary.reset();
  };

  return (
    <Card className="border-2 border-border bg-card" data-testid="accident-summary">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-foreground" aria-hidden="true" />
          <h3 className="font-display font-bold text-foreground text-sm">Accident patterns · {monthLabel}</h3>
        </div>

        {signedIn && allRecords.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              {allRecords.length} accident {allRecords.length === 1 ? 'record' : 'records'} · {ACCIDENT_TYPE_OPTIONS.map(option => `${typeCounts[option.value]} ${option.label}`).join(' · ')}
            </p>
            <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Accident type filter">
              {FILTER_OPTIONS.map(option => (
                <Button
                  key={option.value}
                  type="button"
                  variant="outline"
                  aria-pressed={selectedType === option.value}
                  disabled={summary.isPending}
                  onClick={() => chooseFilter(option.value)}
                  className={`h-11 min-w-0 px-1 rounded-xl font-display text-xs font-bold ${selectedType === option.value ? 'ring-2 ring-foreground' : ''}`}
                >
                  {option.label}
                </Button>
              ))}
            </div>
            <p className="text-[11px] text-muted-foreground">Multi-type accidents count in each type.</p>
          </div>
        )}

        {!signedIn ? (
          <p className="text-sm text-muted-foreground">
            <Link to="/auth" className="font-bold underline text-foreground">Sign in</Link> to summarize accident patterns.
          </p>
        ) : state === 'none' ? (
          <p className="text-sm text-muted-foreground">{selectedType === 'all' ? 'No accidents this month.' : `No ${selectedLabel} accidents this month.`}</p>
        ) : state === 'too_few' ? (
          <p className="text-sm text-muted-foreground">
            {accidents} {selectedType === 'all' ? (accidents === 1 ? 'accident' : 'accidents') : `${selectedLabel} ${accidents === 1 ? 'accident' : 'accidents'}`} this month — too few to call a pattern.
          </p>
        ) : (
          <>
            {result?.status === 'ready' && result.patterns ? (
              <>
                <ul className="space-y-2">
                  {result.patterns.map((pattern, i) => (
                    <li key={i} className="rounded-xl p-3 bg-muted">
                      <p className="text-sm font-display font-bold text-foreground break-words">{pattern.title}</p>
                      <p className="text-xs text-muted-foreground mt-1 break-words">{pattern.explanation}</p>
                    </li>
                  ))}
                </ul>
                <p className="text-[11px] text-muted-foreground">
                  Written by AI from {result.accidents} {selectedType === 'all' ? 'accident records' : `${selectedLabel} accident records`} and your saved records and notes for {monthLabel}. Treat it as a hint, not a diagnosis.
                </p>
              </>
            ) : result ? (
              <p className="text-sm text-muted-foreground">
                {result.status === 'none' ? 'No accidents this month.' : 'Too few accidents this month to call a pattern.'}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                {accidents} {selectedType === 'all' ? 'accidents' : `${selectedLabel} accidents`} this month. Get a short AI-written summary of what they have in common, based on this month's saved records and notes.
              </p>
            )}

            {summary.isError && (
              <p role="alert" className="text-sm font-bold text-destructive break-words">{summary.error.message}</p>
            )}

            <Button
              type="button"
              variant="outline"
              onClick={() => summary.mutate()}
              disabled={summary.isPending}
              className="w-full h-12 rounded-2xl font-display font-bold border-2 border-border text-foreground"
            >
              {summary.isPending ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />Reading this month's records…</>
              ) : (
                <><Sparkles className="w-4 h-4 mr-2" aria-hidden="true" />{summary.isError ? 'Try again' : result ? 'Summarize again' : `Summarize ${selectedType === 'all' ? 'accidents' : `${selectedLabel} accidents`}`}</>
              )}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default AccidentSummary;
