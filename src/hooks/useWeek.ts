import { useQuery } from '@tanstack/react-query';
import { roundToGrid } from '../../shared/geo';
import { fetchWeek } from '../lib/api';
import type { SavedLocation } from '../lib/db';

export function useWeek(location: SavedLocation | null | undefined) {
  const lat = location ? roundToGrid(location.lat) : null;
  const lon = location ? roundToGrid(location.lon) : null;
  return useQuery({
    queryKey: ['week', lat, lon],
    queryFn: () => fetchWeek(lat!, lon!),
    enabled: lat !== null && lon !== null,
    staleTime: 30 * 60 * 1000,
  });
}
