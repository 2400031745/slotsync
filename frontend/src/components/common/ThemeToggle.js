import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

/**
 * Glossy Apple Liquid Glass Light / Dark Mode switch placed cleanly on every page.
 * Supports compact icon mode (for headers/toolbars) and pill mode (with label).
 */
export function ThemeToggle({ showLabel = false, className = '' }) {
  const { isDark, toggleTheme } = useTheme();
  const nextLabel = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={nextLabel}
      aria-pressed={isDark}
      title={nextLabel}
      className={`group relative inline-flex items-center justify-center gap-2 rounded-2xl border transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-radium/60 ${
        isDark
          ? 'border-cobalt-sky/35 bg-[#0D1B38]/85 text-radium shadow-[0_6px_20px_-8px_rgba(36,240,142,0.45)] hover:border-radium/60 hover:bg-[#132852]'
          : 'border-cobalt/15 bg-white/85 text-cobalt shadow-sm hover:bg-cobalt hover:text-white'
      } ${showLabel ? 'px-3.5 py-2 text-xs font-bold' : 'h-9 w-9'} ${className}`}
    >
      {isDark ? (
        <Sun className="h-4 w-4 transition-transform duration-300 group-hover:rotate-45" />
      ) : (
        <Moon className="h-4 w-4 transition-transform duration-300 group-hover:-rotate-12" />
      )}
      {showLabel && <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>}
    </button>
  );
}
