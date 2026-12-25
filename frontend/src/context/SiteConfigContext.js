import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const DEFAULT_CONFIG = {
  site_name: 'SlotSync',
  site_tagline: 'Smart Campus Resource Booking & Queue Engine',
  hero_title_line1: 'Campus Resources.',
  hero_title_highlight: 'Fluidly Orchestrated.',
  hero_description:
    'Reserve laboratories, auditoriums, project pods, and shared hardware with atomic conflict locks, fair priority queues, smart alternatives, and real-time campus analytics.',
  announcement_enabled: 'false',
  announcement_text: '',
  registration_open: 'true',
  maintenance_mode: 'false',
  maintenance_message: 'SlotSync is undergoing scheduled maintenance.',
  support_email: 'support@slotsync.campus.edu',
};

const SiteConfigContext = createContext({
  config: DEFAULT_CONFIG,
  refreshConfig: () => Promise.resolve(),
});

export function SiteConfigProvider({ children }) {
  const [config, setConfig] = useState(DEFAULT_CONFIG);

  const refreshConfig = useCallback(async () => {
    try {
      const res = await api.get('/meta/site-config');
      if (res.data?.data) {
        setConfig((prev) => ({ ...prev, ...res.data.data }));
      }
    } catch {
      // Fallback to defaults silently if offline
    }
  }, []);

  useEffect(() => {
    refreshConfig();
  }, [refreshConfig]);

  return (
    <SiteConfigContext.Provider value={{ config, refreshConfig }}>
      {children}
    </SiteConfigContext.Provider>
  );
}

export function useSiteConfig() {
  return useContext(SiteConfigContext);
}
