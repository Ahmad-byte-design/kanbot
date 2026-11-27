import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { PROJECT_ROUTES } from '../constants/projects.constants';
import { canManageProject, isSharedProject } from '../lib/project-access';
import { projectIcon } from '../lib/status-meta';
import type { ProjectListItem } from '../types/projects.types';
import {
  BacklogIcon,
  BoardIcon,
  CalendarIcon,
  CloseIcon,
  MembersIcon,
  MenuIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  SettingsIcon,
  SprintIcon,
  StatusIcon,
} from '../../../assets/icons';
import { AccountMenu } from '../../../components/account-menu';
import { AssistantHost } from '../../ai/components/assistant-host';
import { useTranslation } from '../../../i18n';
import { ProjectSwitcher } from './project-switcher';
import { ProjectMark } from './project-mark';
import { ProjectStatusesProvider } from '../context/project-statuses-context';
import { PageTransition } from '../../../components/motion/page-transition';
import { useBackgroundUrl } from '../hooks/use-backgrounds';
import { projectBackground } from '../lib/status-meta';
import { PresenceProvider, usePresenceSurface } from '../../presence';

interface ProjectShellProps {
  project: ProjectListItem;
  /** The collaborative surface declared by the current page. */
  surfaceId?: string;
  children: ReactNode;
}

/** Declares the page surface from inside the presence provider. */
function PresenceSurfaceTracker({ surfaceId }: { surfaceId: string }) {
  usePresenceSurface(surfaceId);
  return null;
}

const SIDEBAR_STORAGE_KEY = 'kanbot-sidebar-collapsed';

function readCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

const NAV_ITEM =
  'flex items-center gap-2 whitespace-nowrap rounded-md text-[13px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/40';

interface SidebarLinkProps {
  to: string;
  icon: ReactNode;
  label: string;
  collapsed: boolean;
  onNavigate?: () => void;
}

function SidebarLink({ to, icon, label, collapsed, onNavigate }: SidebarLinkProps) {
  return (
    <NavLink
      to={to}
      onClick={onNavigate}
      title={collapsed ? label : undefined}
      aria-label={label}
      className={({ isActive }) =>
        [
          NAV_ITEM,
          'shrink-0',
          collapsed ? 'justify-center px-2 py-2' : 'px-2.5 py-1.5',
          isActive
            ? 'bg-sidebar-active font-medium text-sidebar-foreground'
            : 'text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-foreground',
        ].join(' ')
      }
    >
      {icon}
      {collapsed ? null : <span>{label}</span>}
    </NavLink>
  );
}

/** Divides the workspace links from the project settings links. */
function SidebarSectionLabel({ label, collapsed }: { label: string; collapsed: boolean }) {
  if (collapsed) {
    return (
      <div
        aria-hidden="true"
        className="mx-auto my-1.5 hidden h-px w-6 bg-sidebar-border lg:block"
      />
    );
  }
  return (
    <p className="px-2.5 pt-3 pb-1 text-[10px] font-semibold tracking-[0.12em] text-sidebar-muted uppercase">
      {label}
    </p>
  );
}

/**
 * The persistent workspace frame: a collapsible rail with the project switcher,
 * navigation, theme/language controls and the page content. The current project
 * always comes from the URL, never from component state.
 */
export function ProjectShell({ project, surfaceId = 'project', children }: ProjectShellProps) {
  const { t, isRtl } = useTranslation();
  const location = useLocation();
  const background = useBackgroundUrl(projectBackground(project));
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close the mobile drawer whenever the route changes (including back/forward).
  const [lastPath, setLastPath] = useState(location.pathname);
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname);
    setMobileOpen(false);
  }

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Persisting is best-effort.
      }
      return next;
    });
  }

  const aside = (
    <aside
      aria-label={t('nav.projectNavigation')}
      className={[
        'bg-sidebar text-sidebar-foreground',
        'fixed inset-y-0 start-0 z-50 flex flex-col transition-transform duration-200 ease-out',
        mobileOpen ? 'translate-x-0' : isRtl ? 'translate-x-full' : '-translate-x-full',
        // Desktop: stay fixed in place while the page content scrolls.
        'lg:z-30 lg:h-svh lg:translate-x-0 lg:transition-none',
        collapsed ? 'w-64 lg:w-16' : 'w-64 lg:w-[236px]',
      ].join(' ')}
    >
      {/* logo */}
      <div
        className={[
          'flex items-center gap-2 px-3 pt-3 pb-2',
          collapsed ? 'lg:flex-col lg:px-2' : 'justify-between',
        ].join(' ')}
      >
        <Link
          to={PROJECT_ROUTES.list}
          aria-label={t('shell.allProjects')}
          title={t('shell.allProjects')}
          className="inline-flex min-w-0 items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-white/50"
        >
          <img src="/kanbot-icon.svg" alt="" className="size-7 shrink-0 rounded-lg shadow-md shadow-black/25" />
          {collapsed ? null : (
            <span className="font-display text-base font-semibold tracking-tight">Kanbot</span>
          )}
        </Link>

        <div className={collapsed ? 'hidden lg:flex lg:flex-col lg:items-center' : 'flex items-center gap-1'}>
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? t('shell.expandSidebar') : t('shell.collapseSidebar')}
            title={collapsed ? t('shell.expandSidebar') : t('shell.collapseSidebar')}
            className="hidden size-7 place-items-center rounded-md text-sidebar-muted outline-none transition-colors hover:bg-sidebar-hover hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-white/40 lg:grid"
          >
            {collapsed ? (
              <PanelLeftOpenIcon width={16} height={16} className="rtl:rotate-180" />
            ) : (
              <PanelLeftCloseIcon width={16} height={16} className="rtl:rotate-180" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label={t('shell.closeMenu')}
            title={t('shell.closeMenu')}
            className="grid size-7 place-items-center rounded-md text-sidebar-muted outline-none transition-colors hover:bg-sidebar-hover hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-white/40 lg:hidden"
          >
            <CloseIcon width={16} height={16} />
          </button>
        </div>

      </div>

      <div className={collapsed ? 'px-2' : 'px-2 lg:px-2.5 '}>
        {collapsed ? (
          <Link
            to={PROJECT_ROUTES.backlog(project.id)}
            aria-label={project.name}
            title={project.name}
            className="mx-auto hidden w-fit lg:block"
          >
            <ProjectMark
              projectId={project.id}
              projectKey={project.key}
              icon={projectIcon(project)}
              size="sm"
            />
          </Link>
        ) : (
          <ProjectSwitcher current={project} />
        )}
      </div>

      <nav
        aria-label={t('nav.projectNavigation')}
        className={[
          'flex gap-1 overflow-x-auto px-2 pt-3 pb-2 lg:flex-1 flex-col lg:overflow-visible',
          collapsed ? 'lg:items-center lg:px-2' : 'lg:px-2',
        ].join(' ')}
      >
        <SidebarLink
          to={PROJECT_ROUTES.backlog(project.id)}
          icon={<BacklogIcon width={16} height={16} />}
          label={t('nav.backlog')}
          collapsed={collapsed}
        />
        <SidebarLink
          to={PROJECT_ROUTES.board(project.id)}
          icon={<BoardIcon width={16} height={16} />}
          label={t('nav.board')}
          collapsed={collapsed}
        />
        <SidebarLink
          to={PROJECT_ROUTES.sprints(project.id)}
          icon={<SprintIcon width={16} height={16} />}
          label={t('nav.sprints')}
          collapsed={collapsed}
        />
        <SidebarLink
          to={PROJECT_ROUTES.timeline(project.id)}
          icon={<CalendarIcon width={16} height={16} />}
          label={t('nav.timeline')}
          collapsed={collapsed}
        />
        <SidebarSectionLabel label={t('nav.settings')} collapsed={collapsed} />
        <SidebarLink
          to={PROJECT_ROUTES.settings(project.id)}
          icon={<SettingsIcon width={16} height={16} />}
          label={t('nav.projectSettings')}
          collapsed={collapsed}
        />
        <SidebarLink
          to={PROJECT_ROUTES.statuses(project.id)}
          icon={<StatusIcon width={16} height={16} />}
          label={t('nav.statuses')}
          collapsed={collapsed}
        />
        <SidebarLink
          to={PROJECT_ROUTES.members(project.id)}
          icon={<MembersIcon width={16} height={16} />}
          label={t('nav.members')}
          collapsed={collapsed}
        />
      </nav>

      <div className="mt-2 border-t border-sidebar-border p-2">
        {collapsed ? (
          <div className="flex justify-start lg:justify-center">
            <AccountMenu compact tone="sidebar" direction="up" align="start" />
          </div>
        ) : (
          <AccountMenu tone="sidebar" direction="up" align="start" />
        )}
      </div>
    </aside>
  );

  const frame = (
    <div className="min-h-svh bg-background">
      {/* Mobile app bar: the rail becomes a drawer behind the menu button. */}
      <div className="flex items-center justify-between gap-2 border-b border-sidebar-border bg-sidebar px-3 py-2 text-sidebar-foreground lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label={t('shell.openMenu')}
          title={t('shell.openMenu')}
          className="grid size-8 place-items-center rounded-md text-sidebar-muted outline-none transition-colors hover:bg-sidebar-hover hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <MenuIcon width={18} height={18} />
        </button>
        <Link to={PROJECT_ROUTES.list} className="inline-flex items-center gap-2">
          <img src="/kanbot-icon.svg" alt="" className="size-6 rounded-md shadow" />
          <span className="font-display text-sm font-semibold">Kanbot</span>
        </Link>
        <div className="flex items-center gap-1">
          <AccountMenu compact tone="sidebar" />
        </div>
      </div>

      {mobileOpen ? (
        <button
          type="button"
          aria-label={t('shell.closeMenu')}
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] lg:hidden"
        />
      ) : null}

      <div
        className={
          // The rail is fixed on desktop, so the content only needs matching
          // inline-start padding instead of a grid column.
          collapsed ? 'lg:ps-16' : 'lg:ps-[236px]'
        }
      >
        {aside}

        {/* The project cover fills the whole workspace viewport, not just the toolbar. */}
        <div className="relative min-h-svh min-w-0 bg-background">
          {background ? (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat lg:bg-fixed"
                style={{ backgroundImage: `url(${background})` }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background/55 via-background/75 to-background/90"
              />
            </>
          ) : null}

          <div className="relative">
            <PageTransition>{children}</PageTransition>
          </div>
        </div>
      </div>

      <AssistantHost projectId={project.id} canManage={canManageProject(project)} />
    </div>
  );

  return (
    <ProjectStatusesProvider project={project}>
      <PresenceProvider projectId={project.id} enabled={isSharedProject(project)}>
        <PresenceSurfaceTracker surfaceId={surfaceId} />
        {frame}
      </PresenceProvider>
    </ProjectStatusesProvider>
  );
}
