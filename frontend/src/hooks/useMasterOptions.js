import { useEffect, useState } from 'react';
import { fetchAppBootstrap } from '../services/appConfigService';

/** Load an administrator-managed option list while keeping a safe offline default. */
export default function useMasterOptions(key, fallback) {
  const [options, setOptions] = useState(fallback);

  useEffect(() => {
    let active = true;
    fetchAppBootstrap()
      .then((config) => {
        const value = config?.masterOptions?.[key];
        if (active && Array.isArray(value) && value.length > 0) setOptions(value);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [key]);

  return options;
}
