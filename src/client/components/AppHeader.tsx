import { useEffect, useRef, useState } from 'react';
import { CalendarDays, DatabaseBackup, Library, Menu, RefreshCw, Search, Table2 } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';

const primaryLinks = [
  { to: '/papers', label: 'All Papers', Icon: Library },
  { to: '/added', label: 'Recently added', Icon: CalendarDays },
  { to: '/reports', label: 'Reports', Icon: Table2 },
  { to: '/search', label: 'Search', Icon: Search },
];
const utilityLinks = [
  { to: '/zotero', label: 'Zotero', Icon: RefreshCw },
  { to: '/backup', label: 'Backup & Restore', Icon: DatabaseBackup },
];

export function AppHeader() {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (open) menu.current?.querySelector<HTMLAnchorElement>('[role="menuitem"]')?.focus();
  }, [open]);
  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || !open) return;
      setOpen(false);
      trigger.current?.focus();
    }
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  function handleMenuKeys(event: React.KeyboardEvent<HTMLElement>) {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const items = [...event.currentTarget.querySelectorAll<HTMLAnchorElement>('a')];
    const current = items.indexOf(document.activeElement as HTMLAnchorElement);
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 :
      (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    event.preventDefault();
    items[index]?.focus();
  }

  return <header className="app-header app-shell-header">
    <Link className="topbar-brand" to="/papers" aria-label="Paper Organizer home">
      <span className="brand-mark">P</span><strong>Paper Organizer</strong>
    </Link>
    <nav className="header-links" aria-label="Main navigation">
      {primaryLinks.map(({ to, label, Icon }) => <NavLink key={to} to={to}>
        <Icon size={16} aria-hidden="true" /> {label}
      </NavLink>)}
    </nav>
    <div className="nav-menu" ref={menu}>
      <button ref={trigger} className="nav-menu-trigger" type="button" aria-expanded={open} aria-haspopup="menu"
        onClick={() => setOpen(value => !value)}><Menu size={17} /> <span>Menu</span></button>
      {open && <nav className="nav-menu-popover" aria-label="Application menu" role="menu" onKeyDown={handleMenuKeys}>
        {[...primaryLinks, ...utilityLinks].map(({ to, label, Icon }) =>
          <Link key={to} role="menuitem" to={to} onClick={() => setOpen(false)}><Icon size={16} aria-hidden="true" /> {label}</Link>)}
      </nav>}
    </div>
  </header>;
}
