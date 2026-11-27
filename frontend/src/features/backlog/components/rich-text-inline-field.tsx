import { lt } from '../../../i18n';
import { useMemo, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { PencilIcon } from '../../../assets/icons';
import { Button, RichTextEditor } from '../../../components/ui';
import { markdownToHtml } from '../../../lib/rich-text';

interface RichTextInlineFieldProps {
  id?: string;
  /** Used for the accessible name of the editor and its edit button. */
  label: string;
  /** Markdown stored on the todo. */
  value: string;
  /** Called with the live Markdown while the editor is open. */
  onChange: (value: string) => void;
  placeholder?: string;
  /** Shown in muted text when the field is empty. */
  emptyText?: string;
  maxLength?: number;
  disabled?: boolean;
}

/**
 * The description reads as formatted text until it is double-clicked (or the
 * pencil is pressed), then it becomes the Word-like rich-text editor. The
 * editor commits changes live; Escape restores the value it opened with.
 */
export function RichTextInlineField({
  id,
  label,
  value,
  onChange,
  placeholder = 'Write a description…',
  emptyText = lt('No description yet. Double-click to add one.'),
  maxLength,
  disabled = false,
}: RichTextInlineFieldProps) {
  const [editing, setEditing] = useState(false);
  const valueAtStart = useRef(value);
  const html = useMemo(() => markdownToHtml(value), [value]);
  const hasContent = value.trim() !== '';

  function startEditing() {
    if (disabled || editing) return;
    valueAtStart.current = value;
    setEditing(true);
  }

  function finishEditing() {
    setEditing(false);
  }

  function cancelEditing() {
    onChange(valueAtStart.current);
    setEditing(false);
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (!editing) return;

    // Toolbar buttons and the link field live inside this wrapper; keep editing.
    const next = event.relatedTarget as Node | null;
    if (next && event.currentTarget.contains(next)) return;
    finishEditing();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!editing) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cancelEditing();
      return;
    }

    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      finishEditing();
    }
  }

  if (editing) {
    return (
      <div onBlur={handleBlur} onKeyDown={handleKeyDown} className="flex flex-col gap-1.5">
        <RichTextEditor
          id={id}
          label={label}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          maxLength={maxLength}
          disabled={disabled}
          autoFocus
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-muted-foreground">
            Use the toolbar · Ctrl+Enter to finish · Esc to cancel
          </p>
          <Button type="button" size="sm" variant="outline" onClick={finishEditing}>
            Done
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="group/inline relative">
      <div
        onDoubleClick={startEditing}
        title={disabled ? undefined : lt('Double-click to write')}
        className={[
          'min-w-0 rounded-md text-sm leading-relaxed text-foreground',
          disabled ? '' : 'cursor-text pe-8',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {hasContent ? (
          <div
            className="rich-text-content"
            // markdownToHtml sanitizes the HTML before it reaches the DOM.
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <p className="whitespace-pre-wrap text-muted-foreground">{emptyText}</p>
        )}
      </div>

      {disabled ? null : (
        <button
          type="button"
          onClick={startEditing}
          aria-label={`Edit ${label}`}
          title={`Edit ${label} (or double-click the text)`}
          className="absolute end-0 top-0 grid size-7 place-items-center rounded-md text-muted-foreground opacity-0 outline-none transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring group-hover/inline:opacity-100"
        >
          <PencilIcon width={13} height={13} />
        </button>
      )}
    </div>
  );
}
