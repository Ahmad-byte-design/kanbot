import { lt } from '../../../i18n';
import {
  BookOpen,
  ExternalLink,
  FileText,
  FolderGit2,
  Search,
  Video,
  type LucideIcon,
} from 'lucide-react';
import { Alert, Button } from '../../../components/ui';
import { errorMessage } from '../../../services/client';
import type { TodoResource, TodoResourceKind } from '../../../types/api';
import { useTodoAnalysis } from '../hooks/use-todo-analysis';

const KIND_META: Record<TodoResourceKind, { label: string; Icon: LucideIcon }> = {
  article: { get label() { return lt('Article'); }, Icon: FileText },
  docs: { get label() { return lt('Docs'); }, Icon: BookOpen },
  repo: { get label() { return lt('Repo'); }, Icon: FolderGit2 },
  video: { get label() { return lt('Video'); }, Icon: Video },
  search: { get label() { return lt('Search'); }, Icon: Search },
};

function ResourceLink({ resource, compact = false }: { resource: TodoResource; compact?: boolean }) {
  const { label, Icon } = KIND_META[resource.kind];

  if (compact) {
    return (
      <a
        href={resource.url}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex items-center gap-2 rounded-md px-2 py-1.5 text-xs text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Icon size={13} className="shrink-0" aria-hidden="true" />
        <span className="truncate">{resource.title}</span>
        <ExternalLink
          size={11}
          className="ms-auto shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
          aria-hidden="true"
        />
      </a>
    );
  }

  return (
    <a
      href={resource.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-start gap-2.5 rounded-lg border border-border bg-card p-2.5 outline-none transition-colors hover:border-ring/50 hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
        <Icon size={14} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[13px] font-semibold text-foreground">
          <span className="truncate">{resource.title}</span>
          <ExternalLink
            size={11}
            className="shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
            aria-hidden="true"
          />
        </span>
        <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
          {resource.description}
        </span>
        <span className="mt-1 block text-[10px] font-semibold tracking-[0.1em] text-muted-foreground/80 uppercase">
          {resource.source} · {label}
        </span>
      </span>
    </a>
  );
}

function ResourcesSkeleton() {
  return (
    <div className="flex flex-col gap-2" role="status" aria-live="polite">
      <span className="sr-only">{lt('Loading learning resources…')}</span>
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="flex animate-pulse items-start gap-2.5 rounded-lg border border-border p-2.5"
        >
          <span className="size-7 shrink-0 rounded-md bg-muted" />
          <span className="flex-1 space-y-1.5">
            <span className="block h-3 w-2/3 rounded bg-muted" />
            <span className="block h-2.5 w-full rounded bg-muted" />
            <span className="block h-2 w-1/3 rounded bg-muted" />
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * The resource list for one todo: matched topics, curated links and ready-made
 * searches. Mounted only when the caller opens the section, so it fetches on
 * demand and the result stays cached for five minutes.
 */
export function TodoResourcesContent({ todoId }: { todoId: string }) {
  const analysis = useTodoAnalysis(todoId);

  if (analysis.isPending) return <ResourcesSkeleton />;

  if (analysis.error || !analysis.data) {
    return (
      <div className="flex flex-col gap-2">
        <Alert
          variant="error"
          message={lt('Could not load resources. {error}', { error: errorMessage(analysis.error) })}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="self-start"
          onClick={() => void analysis.refetch()}
        >
          {lt('Try again')}
        </Button>
      </div>
    );
  }

  const { summary, topics, resources, searchLinks, sprintGoal } = analysis.data;

  return (
    <div className="flex flex-col gap-4">
      <div>
        {sprintGoal ? (
          <div className="mb-3 rounded-lg border border-border bg-muted/40 px-3 py-2">
            <p className="text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              {lt('Sprint goal')}
            </p>
            <p className="mt-0.5 text-sm leading-relaxed text-foreground">{sprintGoal}</p>
          </div>
        ) : null}
        <p className="text-sm leading-relaxed text-muted-foreground">{summary}</p>
        {topics.length > 0 ? (
          <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={lt('Matched concepts')}>
            {topics.map((topic) => (
              <li
                key={topic}
                className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] text-primary uppercase"
              >
                {topic}
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <ul className="flex flex-col gap-2" aria-label={lt('Recommended resources')}>
        {resources.map((resource) => (
          <li key={resource.url}>
            <ResourceLink resource={resource} />
          </li>
        ))}
      </ul>

      {searchLinks.length > 0 ? (
        <div>
          <h3 className="px-2 text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
            {lt('Search more')}
          </h3>
          <ul className="mt-1 flex flex-col" aria-label={lt('Search links')}>
            {searchLinks.map((link) => (
              <li key={link.url}>
                <ResourceLink resource={link} compact />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
