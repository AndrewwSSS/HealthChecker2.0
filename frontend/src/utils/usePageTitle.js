import { useEffect } from 'react';

const APP_NAME = 'HealthChecker';

/** Sets the browser tab title: usePageTitle('Meals') → "Meals - HealthChecker". */
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} - ${APP_NAME}` : APP_NAME;
  }, [title]);
}
