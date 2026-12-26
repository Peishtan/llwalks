import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { Droplets, PawPrint, CalendarIcon, AlertTriangle } from 'lucide-react';
import PoopIcon from '@/components/PoopIcon';
import { cn } from '@/lib/utils';
import { WEATHER_OPTIONS, type Weather, type WalkLogData } from '@/lib/weather';
import { ACCIDENT_TYPE_OPTIONS, type AccidentType } from '@/lib/accident-types';

interface LogWalkDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: WalkLogData) => void;
  isPending?: boolean;
}

const LogWalkDialog = ({ open, onOpenChange, onSubmit, isPending }: LogWalkDialogProps) => {
  const [weather, setWeather] = useState<Weather>('sun');
  const [logDate, setLogDate] = useState<Date>(new Date());
  const [didPee, setDidPee] = useState(false);
  const [didPoop, setDidPoop] = useState(false);
  const [accident, setAccident] = useState(false);
  const [accidentTypes, setAccidentTypes] = useState<AccidentType[]>([]);
  const [accidentTypeError, setAccidentTypeError] = useState(false);
  const [notes, setNotes] = useState('');

  const handleSubmit = () => {
    if (accident && accidentTypes.length === 0) {
      setAccidentTypeError(true);
      return;
    }
    onSubmit({ weather, date: logDate, didPee, didPoop, accident, accidentTypes: accident ? accidentTypes : [], notes: notes.trim() || undefined });
  };

  const toggleAccident = () => {
    const next = !accident;
    setAccident(next);
    setAccidentTypes(next ? [...(didPee ? ['pee' as const] : []), ...(didPoop ? ['poop' as const] : [])] : []);
    setAccidentTypeError(false);
  };

  const toggleAccidentType = (type: AccidentType) => {
    setAccidentTypes(current => current.includes(type) ? current.filter(value => value !== type) : [...current, type]);
    setAccidentTypeError(false);
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (newOpen) {
      setLogDate(new Date());
      setWeather('sun');
      setDidPee(false);
      setDidPoop(false);
      setAccident(false);
      setAccidentTypes([]);
      setAccidentTypeError(false);
      setNotes('');
    }
    onOpenChange(newOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-sm rounded-2xl border-2 max-h-[90dvh] overflow-y-auto" style={{ borderColor: '#D7C4A5', background: '#FFF8F0' }}>
        <DialogHeader>
          <DialogTitle className="font-display font-bold text-xl text-center" style={{ color: '#5D4037' }}>
            Log a Walk
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 pt-2">
          {/* Date picker */}
          <div>
            <p className="text-xs font-display font-bold mb-2" style={{ color: '#8D6E63' }}>Date</p>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="w-full justify-start text-left font-display rounded-2xl h-12"
                  style={{ borderColor: '#A1887F', background: '#FFF8F0', color: '#5D4037' }}
                >
                  <CalendarIcon className="w-4 h-4 mr-2" style={{ color: '#8D6E63' }} />
                  {format(logDate, 'EEEE, MMM d, yyyy')}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={logDate}
                  onSelect={(d) => d && setLogDate(d)}
                  disabled={(d) => d > new Date()}
                  initialFocus
                  className={cn("p-3 pointer-events-auto")}
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Pee & Poop toggles */}
          <div>
            <p className="text-xs font-display font-bold mb-2" style={{ color: '#8D6E63' }}>Did LL also...</p>
            <div className="flex gap-3">
              <Button
                onClick={() => setDidPee(p => !p)}
                variant="outline"
                className={`flex-1 h-14 rounded-2xl font-display font-bold flex flex-col gap-0.5 ${didPee ? 'ring-2' : ''}`}
                style={{
                  borderColor: '#A1887F',
                  background: didPee ? '#F5E6D0' : '#FFF8F0',
                  color: '#5D4037',
                }}
              >
                <Droplets className="w-5 h-5" style={{ color: '#5D4037' }} />
                <span className="text-xs">Pee</span>
              </Button>
              <Button
                onClick={() => setDidPoop(p => !p)}
                variant="outline"
                className={`flex-1 h-14 rounded-2xl font-display font-bold flex flex-col gap-0.5 ${didPoop ? 'ring-2' : ''}`}
                style={{
                  borderColor: '#A1887F',
                  background: didPoop ? '#F5E6D0' : '#FFF8F0',
                  color: '#5D4037',
                }}
              >
                <PoopIcon className="w-5 h-5" style={{ color: '#5D4037' }} />
                <span className="text-xs">Poop</span>
              </Button>
            </div>
            <Button
              type="button"
              onClick={toggleAccident}
              aria-pressed={accident}
              variant="outline"
              className={`mt-3 w-full h-12 rounded-2xl font-display font-bold ${accident ? 'ring-2 ring-foreground' : ''}`}
              style={{
                borderColor: accident ? '#D4943A' : '#A1887F',
                background: accident ? '#F5E6D0' : '#FFF8F0',
                color: '#5D4037',
              }}
            >
              <AlertTriangle className="w-5 h-5 mr-1" aria-hidden="true" />
              Accident (indoors)
            </Button>
            {accident && (
              <div className="mt-3 rounded-2xl border p-3" style={{ borderColor: '#D7C4A5' }}>
                <p className="text-xs font-display font-bold" style={{ color: '#8D6E63' }}>Accident types</p>
                <p className="text-[11px] mb-2" style={{ color: '#8D6E63' }}>Select all that apply.</p>
                <div className="grid grid-cols-3 gap-2" role="group" aria-label="Accident types">
                  {ACCIDENT_TYPE_OPTIONS.map(({ value, label }) => (
                    <Button
                      key={value}
                      type="button"
                      onClick={() => toggleAccidentType(value)}
                      aria-label={`${label} accident`}
                      aria-pressed={accidentTypes.includes(value)}
                      variant="outline"
                      className={`h-12 px-1 rounded-xl font-display font-bold text-xs ${accidentTypes.includes(value) ? 'ring-2 ring-foreground' : ''}`}
                      style={{
                        borderColor: accidentTypes.includes(value) ? '#D4943A' : '#A1887F',
                        background: accidentTypes.includes(value) ? '#F5E6D0' : '#FFF8F0',
                        color: '#5D4037',
                      }}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
                {accidentTypeError && (
                  <p role="alert" className="mt-2 text-xs font-bold" style={{ color: '#5D4037' }}>Choose at least one accident type.</p>
                )}
              </div>
            )}
          </div>

          {/* Weather */}
          <div>
            <p className="text-xs font-display font-bold mb-2" style={{ color: '#8D6E63' }}>Weather</p>
            <div className="grid grid-cols-2 gap-3" role="group" aria-label="Weather">
              {WEATHER_OPTIONS.map(({ value, label, Icon }) => (
                <Button
                  key={value}
                  type="button"
                  onClick={() => setWeather(value)}
                  aria-pressed={weather === value}
                  variant="outline"
                  className={`h-12 rounded-2xl font-display font-bold ${weather === value ? 'ring-2 ring-foreground' : ''}`}
                  style={{
                    borderColor: '#A1887F',
                    background: weather === value ? '#F5E6D0' : '#FFF8F0',
                    color: '#5D4037',
                  }}
                >
                  <Icon className="w-5 h-5 mr-1" aria-hidden="true" />
                  {label}
                </Button>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <p className="text-xs font-display font-bold mb-2" style={{ color: '#8D6E63' }}>Notes (optional)</p>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="How was the walk? Any highlights?"
              className="rounded-xl resize-none"
              style={{ borderColor: '#A1887F', background: '#FFF8F0', color: '#5D4037' }}
              rows={2}
            />
          </div>

          {/* Submit button */}
          <motion.div whileTap={{ scale: 0.97 }}>
            <Button
              onClick={handleSubmit}
              disabled={isPending}
              className="w-full h-14 rounded-2xl text-base font-display font-bold shadow-md"
              style={{ background: '#8D6E63', color: '#FFF8F0' }}
            >
              <PawPrint className="w-5 h-5 mr-2" />
              Log Walk
            </Button>
          </motion.div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default LogWalkDialog;
