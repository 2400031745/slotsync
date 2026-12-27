import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import { AmbientCanvas } from './AmbientCanvas';
import { useSiteConfig } from '../../context/SiteConfigContext';

export function GlassPublicHeader({ rightSlot }) {
  const { config } = useSiteConfig();
  return (
    <header className="sticky top-3 z-40 mx-3 mt-3 sm:mx-6">
      <div className="ss-glass-strong mx-auto flex h-16 max-w-7xl items-center justify-between rounded-[22px] px-4 sm:px-6">
        <div className="flex items-center gap-4">
          <Link to="/"><Logo size="sm" siteName={config.site_name} /></Link>
          <Link to="/" className="hidden items-center gap-1 text-xs font-bold text-cobalt/70 hover:text-cobalt sm:inline-flex">
            <ArrowLeft className="h-3.5 w-3.5" /> Home
          </Link>
        </div>
        <div className="flex items-center gap-2.5">
          <ThemeToggle />
          {rightSlot || (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-cobalt-ice/70 px-3 py-1 text-[11px] font-bold text-cobalt">
              <ShieldCheck className="h-3.5 w-3.5 text-radium-deep" /> Liquid Glass Edition
            </span>
          )}
        </div>
      </div>
    </header>
  );
}

export { AmbientCanvas };
