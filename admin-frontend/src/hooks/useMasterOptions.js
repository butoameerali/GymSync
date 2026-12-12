import { useEffect, useState } from 'react';

export default function useMasterOptions(key, fallback) {
  const [options, setOptions] = useState(fallback);

  useEffect(() => {
    let active = true;
    fetch('/api/app-config/bootstrap')
      .then((res) => (res.ok ? res.json() : null))
      .then((config) => {
        const list = config?.masterOptions?.[key];
        if (active && Array.isArray(list) && list.length > 0) setOptions(list);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [key]);

  return options;
}
