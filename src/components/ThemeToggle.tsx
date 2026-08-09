/**
 * Header theme toggle.
 *
 * Deliberately stateless: the resolved theme is owned by useTheme, so this
 * button can never disagree with what the document is actually showing — it
 * only ever reflects the `theme` prop and asks its parent to change it.
 */
import type { Theme } from '../state/themePreference';

export interface ThemeToggleProps {
  theme: Theme;
  onToggle: () => void;
}

export default function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      className="theme-toggle"
      data-testid="theme-toggle"
      aria-pressed={theme === 'dark'}
      aria-label={`Switch to the ${next} theme`}
      onClick={onToggle}
    >
      {next === 'light' ? 'Light' : 'Dark'}
    </button>
  );
}
