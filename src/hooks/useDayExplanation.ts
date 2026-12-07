import { useQuery } from '@tanstack/react-query';
import { roundToGrid } from '../../shared/geo';
import { fetchDay } from '../lib/api';
import type { SavedLocation } from '../lib/db';

export function useDayExplanation(location: SavedLocation | null | undefined, date: string) {
  const lat = location ? roundToGrid(location.lat) : null;
  const lon = location ? roundToGrid(location.lon) : null;
  return useQuery({
    queryKey: ['day', lat, lon, date],
    queryFn: () => fetchDay(lat!, lon!, date),
    enabled: lat !== null && lon !== null && date !== '',
    staleTime: 30 * 60 * 1000,
    retry: 0,
  });
}
