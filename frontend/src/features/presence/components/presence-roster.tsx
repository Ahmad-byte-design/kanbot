import { lt } from '../../../i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GroupMember, PresenceMember, PresenceState } from '../../../types/api';
import { useProjectMembers } from '../../projects/hooks/use-project-members';
import { PRESENCE_CONNECTION_LABEL } from '../constants/presence.constants';
import { usePresence } from '../context/presence-context';
import type { PresenceConnection } from '../types/presence.types';

type RosterState = PresenceState | 'offline';

/** A project collaborator, connected or not. */
interface RosterMember {
  userId: string;
  displayName: string;
  cursorColor: string;
  state: RosterState;
}

const EMPTY_MEMBERS: GroupMember[] = [];

const STATE_LABEL: Record<RosterState, string> = {
  get online() { return lt('Online'); },
  get away() { return lt('Away'); },
  get offline() { return lt('Offline'); },
};

const STATE_ORDER: Record<RosterState, number> = {
  online: 0,
  away: 1,
  offline: 2,
};

const DOT_CLASS: Record<PresenceConnection, string> = {
  connecting: 'bg-warning animate-pulse',
  live: 'bg-success',
  reconnecting: 'bg-warning animate-pulse',
  offline: 'bg-muted-foreground',
};

const MEMBER_DOT_CLASS: Record<RosterState, string> = {
  online: 'bg-success',
  away: 'bg-warning',
  offline: 'bg-muted-foreground',
};

/**
 * Same palette and hash as the server, so an offline collaborator keeps the
 * colour they have when they connect.
 */
const PRESENCE_COLORS = [
  '#2563eb',
  '#db2777',
  '#ea580c',
  '#16a34a',
  '#9333ea',
  '#0891b2',
  '#ca8a04',
  '#dc2626',
  '#4f46e5',
  '#0d9488',
];

function colorFor(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i += 1) {
    hash = (hash * 31 + userId.charCodeAt(i)) | 0;
  }
  return PRESENCE_COLORS[Math.abs(hash) % PRESENCE_COLORS.length]!;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part.charAt(0).toUpperCase()).join('') || '?';
}

function MemberAvatar({ member }: { member: RosterMember }) {
  return (
    <span
      className="relative grid size-6 place-items-center rounded-full text-[9px] font-semibold text-white ring-2 ring-card"
      style={{ backgroundColor: member.cursorColor }}
      title={lt('{name} · {state}', { name: member.displayName, state: STATE_LABEL[member.state] })}
    >
      {initials(member.displayName)}
      <span
        aria-hidden="true"
        className={[
          'absolute -end-0.5 -bottom-0.5 size-1.5 rounded-full ring-1 ring-card',
          MEMBER_DOT_CLASS[member.state],
        ].join(' ')}
      />
    </span>
  );
}

interface PresenceRosterProps {
  projectId: string;
}

/**
 * The collaboration roster in the workspace toolbar. It doubles as the
 * connection badge: Live, Reconnecting or Offline. The list includes every
 * project collaborator — from the project member list — and overlays their
 * live presence state, so people who are offline still appear.
 */
export function PresenceRoster({ projectId }: PresenceRosterProps) {
  const { enabled, connection, members, ownUserId } = usePresence();
  const { data: projectMembers = EMPTY_MEMBERS, isLoading } = useProjectMembers(projectId, {
    enabled,
  });
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const roster = useMemo<RosterMember[]>(() => {
    const live = new Map<string, PresenceMember>(
      members.map((member) => [member.userId, member]),
    );
    const people = projectMembers.map<RosterMember>((member) => {
      const session = live.get(member.userId);
      return {
        userId: member.userId,
        displayName: member.name,
        cursorColor: session?.cursorColor ?? colorFor(member.userId),
        state: session?.state ?? 'offline',
      };
    });

    // While the member list loads, or if it fails, keep anybody who is live.
    const listed = new Set(people.map((member) => member.userId));
    for (const member of members) {
      if (listed.has(member.userId)) continue;
      people.push({
        userId: member.userId,
        displayName: member.displayName,
        cursorColor: member.cursorColor,
        state: member.state,
      });
    }

    return people.sort(
      (a, b) =>
        STATE_ORDER[a.state] - STATE_ORDER[b.state] ||
        a.displayName.localeCompare(b.displayName),
    );
  }, [members, projectMembers]);

  if (!enabled) return null;

  const label = PRESENCE_CONNECTION_LABEL[connection];
  const onlineCount = roster.filter((member) => member.state === 'online').length;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={lt('Collaborators: {label}, {online} of {total} online', { label, online: onlineCount, total: roster.length })}
        title={lt('{label} · {online} online · {total} members', { label, online: onlineCount, total: roster.length })}
        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-2 text-[11px] font-medium text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span aria-hidden="true" className={['size-1.5 rounded-full', DOT_CLASS[connection]].join(' ')} />
        <span className="hidden sm:inline">{label}</span>
        {roster.length > 0 ? (
          <span className="flex -space-x-1.5">
            {roster.slice(0, 3).map((member) => (
              <MemberAvatar key={member.userId} member={member} />
            ))}
            {roster.length > 3 ? (
              <span className="grid size-6 place-items-center rounded-full bg-muted text-[9px] font-semibold text-muted-foreground ring-2 ring-card">
                +{roster.length - 3}
              </span>
            ) : null}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label={lt('People in this project')}
          className="absolute end-0 top-full z-[70] mt-1 w-64 rounded-xl border border-border bg-card p-2 shadow-2xl shadow-black/10"
        >
          <div className="flex items-center justify-between gap-2 px-1.5 pt-0.5 pb-1.5">
            <p className="text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              {lt('In this project')}
            </p>
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
              <span aria-hidden="true" className={['size-1.5 rounded-full', DOT_CLASS[connection]].join(' ')} />
              {label}
            </span>
          </div>

          {roster.length === 0 ? (
            <p className="px-1.5 py-2 text-xs text-muted-foreground">
              {isLoading
                ? lt('Loading people…')
                : connection === 'live'
                  ? lt('Nobody else is here yet.')
                  : lt('Presence is unavailable.')}
            </p>
          ) : (
            <ul className="max-h-64 overflow-y-auto">
              {roster.map((member) => (
                <li
                  key={member.userId}
                  className="flex items-center gap-2 rounded-md px-1.5 py-1.5 text-sm"
                >
                  <MemberAvatar member={member} />
                  <span className="min-w-0 flex-1 truncate text-[13px] text-foreground">
                    {member.displayName}
                    {member.userId === ownUserId ? (
                      <span className="ms-1 text-[11px] text-muted-foreground">{lt('(you)')}</span>
                    ) : null}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {STATE_LABEL[member.state]}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
