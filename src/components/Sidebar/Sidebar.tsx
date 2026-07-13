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
    <nav aria-label="Sidebar" data-state={collapsed ? 'collapsed' : 'expanded'}>
      <button type="button" onClick={handleToggle}>
        {collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      </button>
    </nav>
  );
}
