import { useEffect, useState } from 'react';
import { apiRequest } from '../services/api';

type BootstrapConfig = { masterOptions?: Record<string, unknown> };

export function useMasterOptions<T>(key: string, fallback: T[]): T[] {
  const [options, setOptions] = useState<T[]>(fallback);

  useEffect(() => {
    let active = true;
    apiRequest<BootstrapConfig>('/app-config/bootstrap')
      .then((config) => {
        const value = config?.masterOptions?.[key];
        if (active && Array.isArray(value) && value.length > 0) setOptions(value as T[]);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [key]);

  return options;
}
