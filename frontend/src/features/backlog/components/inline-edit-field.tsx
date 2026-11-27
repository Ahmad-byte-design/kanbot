import { lt } from '../../../i18n';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { PencilIcon } from '../../../assets/icons';

interface InlineEditFieldProps {
  /** Used for the accessible name of the editor and its edit button. */
  label: string;
  value: string;
  /** Called with the committed text (Enter or blur), never on Escape. */
  onChange: (value: string) => void;
  /** A single-line input for titles, a textarea for descriptions. */
  multiline?: boolean;
  placeholder?: string;
  /** Shown in muted text when the field is empty. */
  emptyText?: string;
  maxLength?: number;
  rows?: number;
  disabled?: boolean;
  displayClassName?: string;
  inputClassName?: string;
}

/**
 * Renders a value as a paragraph; a double-click (or the pencil button) turns
 * it into an input. Enter or blur commits, Escape cancels. The value still has
 * to be saved by the surrounding form.
 */
export function InlineEditField({
  label,
  value,
  onChange,
  multiline = false,
  placeholder,
  emptyText = '—',
  maxLength,
  rows = 4,
  disabled = false,
  displayClassName,
  inputClassName,
}: InlineEditFieldProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const editorRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const cancelled = useRef(false);

  useEffect(() => {
    if (!editing) return;
    const editor = editorRef.current;
    editor?.focus();
    if (editor instanceof HTMLInputElement) {
      editor.select();
    } else if (editor) {
      editor.setSelectionRange(editor.value.length, editor.value.length);
    }
  }, [editing]);

  function startEditing() {
    if (disabled || editing) return;
    cancelled.current = false;
    setDraft(value);
    setEditing(true);
  }

  function commit() {
    if (cancelled.current) {
      cancelled.current = false;
      return;
    }
    setEditing(false);
    const next = multiline ? draft.replace(/\s+$/, '') : draft.trim();
    if (next !== value) onChange(next);
  }

  function cancel() {
    cancelled.current = true;
    setDraft(value);
    setEditing(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      cancel();
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      commit();
    }
  }

  const editorClassName = [
    'w-full rounded-md border border-input bg-background px-2.5 text-foreground transition-colors',
    'placeholder:text-muted-foreground outline-none',
    'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30',
    'disabled:cursor-not-allowed disabled:opacity-50',
    multiline ? 'py-2 text-sm leading-relaxed' : 'h-9 text-[15px] font-semibold',
    inputClassName ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="group/inline">
      {editing ? (
        <>
          {multiline ? (
            <textarea
              ref={(node) => {
                editorRef.current = node;
              }}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={commit}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              aria-label={label}
              maxLength={maxLength}
              rows={rows}
              className={`${editorClassName} resize-y`}
            />
          ) : (
            <input
              ref={(node) => {
                editorRef.current = node;
              }}
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={commit}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              aria-label={label}
              maxLength={maxLength}
              autoComplete="off"
              className={editorClassName}
            />
          )}
          <p className="mt-1 text-[11px] text-muted-foreground">
            Enter to save · Shift+Enter for a new line · Esc to cancel
          </p>
        </>
      ) : (
        <div className="flex items-start gap-1.5">
          <p
            onDoubleClick={startEditing}
            title={disabled ? undefined : lt('Double-click to edit')}
            className={[
              'min-w-0 flex-1 whitespace-pre-wrap break-words',
              displayClassName ?? 'text-sm text-foreground',
            ].join(' ')}
          >
            {value || <span className="text-muted-foreground">{emptyText}</span>}
          </p>
          {disabled ? null : (
            <button
              type="button"
              onClick={startEditing}
              aria-label={`Edit ${label}`}
              title={`Edit ${label} (or double-click the text)`}
              className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground opacity-0 outline-none transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring group-hover/inline:opacity-100"
            >
              <PencilIcon width={13} height={13} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
