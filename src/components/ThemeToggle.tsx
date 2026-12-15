import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export function useTheme() {
  const [dark, setDark] = useState(() => {
    try {
      const saved = localStorage.getItem('trackfleet.theme');
      return saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);
  function toggle() {
    setDark((current) => {
      try {
        localStorage.setItem('trackfleet.theme', current ? 'light' : 'dark');
      } catch {
        /* Session only. */
      }
      return !current;
    });
  }
  return { dark, toggle };
}

export default function ThemeToggle({ dark, toggle }: ReturnType<typeof useTheme>) {
  const label = dark ? 'Activar modo claro' : 'Activar modo oscuro';
  return (
    <button
      className="icon-button theme-toggle"
      onClick={toggle}
      aria-label={label}
      title={label}
      aria-pressed={dark}
    >
      {dark ? <Sun size={20} /> : <Moon size={20} />}
    </button>
  );
}
