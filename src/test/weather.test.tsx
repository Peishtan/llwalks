import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getWeatherStats, isWeather } from '@/lib/weather';
import LogWalkDialog from '@/components/LogWalkDialog';
import WeatherInsights from '@/components/WeatherInsights';

afterEach(cleanup);

describe('weather selection', () => {
  it('keeps exactly one selection and submits the selected weather', () => {
    const onSubmit = vi.fn();
    render(<LogWalkDialog open onOpenChange={vi.fn()} onSubmit={onSubmit} />);
    for (const label of ['Cloudy', 'Snowy', 'Rainy', 'Sunny']) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${label}$`) }));
      const chosen = ['Sunny', 'Cloudy', 'Rainy', 'Snowy'].filter(name => screen.getByRole('button', { name: new RegExp(`^${name}$`) }).getAttribute('aria-pressed') === 'true');
      expect(chosen).toEqual([label]);
    }
    fireEvent.click(screen.getByRole('button', { name: /^Snowy$/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Log Walk$/ }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ weather: 'snow' }));
  });
  it('accepts only the four supported weather values', () => {
    expect(['sun', 'cloudy', 'rain', 'snow'].every(isWeather)).toBe(true);
    expect(isWeather('hail')).toBe(false);
    expect(isWeather('rain,snow')).toBe(false);
  });
});

describe('weather insights', () => {
  it('counts cloudy and snowy separately and preserves sunny and rainy counts', () => {
    const activities = ['sun', 'cloudy', 'rain', 'snow'].flatMap(weather => Array.from({ length: 3 }, () => ({ activity_type: 'walk', weather })));
    activities.push({ activity_type: 'poop', weather: 'snow' });
    const stats = getWeatherStats(activities);
    expect(stats.map(s => [s.value, s.walks, s.percent])).toEqual([['sun', 3, 25], ['cloudy', 3, 25], ['rain', 3, 25], ['snow', 3, 25]]);
    expect(stats.find(s => s.value === 'snow').poopRate).toBe(33);
    expect(stats.find(s => s.value === 'rain').poopRate).toBe(0);
  });
  it('does not report a rate for missing or insufficient walks', () => {
    expect(getWeatherStats([]).every(s => s.poopRate === null && s.percent === 0)).toBe(true);
    expect(getWeatherStats([{ activity_type: 'walk', weather: 'snow' }]).find(s => s.value === 'snow').poopRate).toBeNull();
  });
  it('shows all four types and not enough data for absent weather', () => {
    render(<WeatherInsights activities={[{ activity_type: 'walk', weather: 'sun', logged_at: '2026-12-20T20:00:00Z' }]} />);
    expect(screen.getByText('Walks by Weather')).toBeInTheDocument();
    for (const label of ['Sunny', 'Cloudy', 'Rainy', 'Snowy']) expect(screen.getAllByText(label)).toHaveLength(2);
    expect(screen.getAllByText('Not enough data')).toHaveLength(4);
  });
});
