import { useEffect } from 'react';
import { getPersisted, setPersisted } from '../../lib/store';
import { useUiStore } from '../../stores/uiStore';

const SIDEBAR_COLLAPSED_KEY = 'sidebar-collapsed';

export function Sidebar() {
  const collapsed = useUiStore((state) => state.sidebarCollapsed);
  const setSidebarCollapsed = useUiStore((state) => state.setSidebarCollapsed);

  useEffect(() => {
    let cancelled = false;
    getPersisted<boolean>(SIDEBAR_COLLAPSED_KEY).then((stored) => {
      if (!cancelled && typeof stored === 'boolean') {
        setSidebarCollapsed(stored);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [setSidebarCollapsed]);

  const handleToggle = () => {
    const next = !collapsed;
    setSidebarCollapsed(next);
    void setPersisted(SIDEBAR_COLLAPSED_KEY, next);
  };

  return (
    <nav
      aria-label="Sidebar"
      data-state={collapsed ? 'collapsed' : 'expanded'}
      className={`flex flex-shrink-0 flex-col border-r border-border-subtle bg-bg-secondary transition-[width] duration-150 ${
        collapsed ? 'w-14' : 'w-60'
      }`}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="m-2 flex items-center gap-2 rounded-md p-2 text-sm text-text-secondary hover:bg-bg-elevated hover:text-text-primary"
      >
        <span aria-hidden="true">{collapsed ? '»' : '«'}</span>
        {!collapsed && <span>Collapse sidebar</span>}
      </button>
    </nav>
  );
}
