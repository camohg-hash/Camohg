import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface ThemeToggleProps {
  className?: string;
  showLabel?: boolean;
  variant?: 'button' | 'segmented';
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ 
  className = '', 
  showLabel = false,
  variant = 'button' 
}) => {
  const { theme, toggleTheme, setTheme } = useTheme();
  const isDark = theme === 'dark';

  if (variant === 'segmented') {
    return (
      <div 
        id="settings-theme-toggle-segmented" 
        className={`inline-flex items-center p-1 rounded-2xl bg-black/40 border border-white/10 ${className}`}
      >
        <button
          type="button"
          onClick={() => setTheme('dark')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all active:scale-95 ${
            isDark 
              ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' 
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
          title="Switch to Dark Mode"
        >
          <Moon className="w-3.5 h-3.5" />
          <span>Dark Mode</span>
        </button>

        <button
          type="button"
          onClick={() => setTheme('light')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all active:scale-95 ${
            !isDark 
              ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' 
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
          title="Switch to Light Mode"
        >
          <Sun className="w-3.5 h-3.5" />
          <span>Light Mode</span>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      id="settings-theme-toggle-btn"
      onClick={toggleTheme}
      className={`relative p-2.5 rounded-xl transition-all duration-300 active:scale-95 flex items-center gap-2 group ${
        isDark 
          ? 'bg-white/5 hover:bg-white/10 text-amber-400 border border-white/10 hover:border-amber-400/30 shadow-sm shadow-amber-500/5' 
          : 'bg-slate-100 hover:bg-slate-200 text-indigo-600 border border-slate-300 hover:border-indigo-400 shadow-sm shadow-indigo-500/5'
      } ${className}`}
      title={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
      aria-label="Toggle Color Theme"
    >
      <div className="relative w-4 h-4 flex items-center justify-center">
        {isDark ? (
          <Sun className="w-4 h-4 text-amber-400 group-hover:rotate-45 transition-transform duration-300" />
        ) : (
          <Moon className="w-4 h-4 text-indigo-600 group-hover:-rotate-12 transition-transform duration-300" />
        )}
      </div>

      {showLabel && (
        <span className="text-[10px] font-black uppercase tracking-wider font-mono">
          {isDark ? 'Light Mode' : 'Dark Mode'}
        </span>
      )}

      {/* Tooltip */}
      <span className="absolute top-full mt-2.5 right-0 bg-slate-950 dark:bg-slate-900 border border-white/15 text-white text-[8px] font-black uppercase px-2 py-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-[100] shadow-xl">
        {isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
      </span>
    </button>
  );
};
