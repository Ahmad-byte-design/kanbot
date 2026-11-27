import type { SprintStatus } from '../../../types/api';

/** Bar fill and border classes, written out so Tailwind sees every variant. */
export const TIMELINE_BAR_STYLES: Record<SprintStatus, string> = {
  active: 'border-tone/50 bg-tone/20 hover:bg-tone/30',
  planned: 'border-dashed border-border bg-secondary hover:bg-accent',
  completed: 'border-border bg-muted hover:bg-muted/80',
};

/** The progress overlay inside a sprint bar. */
export const TIMELINE_BAR_FILL_STYLES: Record<SprintStatus, string> = {
  active: 'bg-tone/55',
  planned: 'bg-muted-foreground/20',
  completed: 'bg-status-done/45',
};
