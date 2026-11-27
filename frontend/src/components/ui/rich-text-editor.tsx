import { lt } from '../../i18n';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type ReactNode,
} from 'react';
import {
  Bold,
  Code,
  Heading1,
  Heading2,
  Italic,
  Link2,
  List,
  ListOrdered,
  Pilcrow,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Underline,
  Undo2,
} from 'lucide-react';
import { htmlToMarkdown, markdownToHtml, sanitizeHtml } from '../../lib/rich-text';

interface RichTextEditorProps {
  id?: string;
  /** Accessible name of the editable area. */
  label: string;
  /** Markdown stored on the todo. */
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  /** Soft limit, measured in Markdown characters. */
  maxLength?: number;
  /** Focus the editable area when it mounts (used by inline editing). */
  autoFocus?: boolean;
  className?: string;
}

interface ToolButtonProps {
  label: string;
  onClick: () => void;
  disabled: boolean;
  children: ReactNode;
  pressed?: boolean;
}

function ToolButton({ label, onClick, disabled, children, pressed }: ToolButtonProps) {
  return (
    <button
      type="button"
      // Keep the selection in the editor while the toolbar button is pressed.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      disabled={disabled}
      className={[
        'grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground outline-none transition-colors',
        'hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
        'disabled:pointer-events-none disabled:opacity-40',
        pressed ? 'bg-muted text-foreground' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </button>
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function placeCaretAtEnd(element: HTMLElement) {
  const range = document.createRange();
  range.selectNodeContents(element);
  range.collapse(false);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

/**
 * A small Word-like editor for todo descriptions.
 *
 * It is deliberately dependency-light and stores Markdown: the browser handles
 * the WYSIWYG part (bold, lists, headings, links, paste from Word/Docs) and
 * `rich-text.ts` converts the DOM back into the text the API already expects.
 */
export function RichTextEditor({
  id,
  label,
  value,
  onChange,
  placeholder = lt('Write a description…'),
  disabled = false,
  maxLength,
  autoFocus = false,
  className,
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const linkInputRef = useRef<HTMLInputElement>(null);
  const lastValueRef = useRef<string | null>(null);
  const lastHtmlRef = useRef('');
  const savedRangeRef = useRef<Range | null>(null);

  const [active, setActive] = useState<Record<string, boolean>>({});
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkValue, setLinkValue] = useState('https://');

  // Keep the DOM in sync when the value changes from outside (AI suggestion,
  // reset, another field) but never while the user is typing in it.
  useLayoutEffect(() => {
    const editor = editorRef.current;
    if (!editor || value === lastValueRef.current) return;
    if (document.activeElement === editor) return;

    editor.innerHTML = markdownToHtml(value);
    lastValueRef.current = value;
    lastHtmlRef.current = editor.innerHTML;
  }, [value]);

  useEffect(() => {
    if (linkOpen) linkInputRef.current?.focus();
  }, [linkOpen]);

  useEffect(() => {
    if (!autoFocus) return;
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    placeCaretAtEnd(editor);
  }, [autoFocus]);

  function isBlank(editor: HTMLElement): boolean {
    return (
      (editor.textContent ?? '').trim() === '' &&
      !editor.querySelector('pre, ul, ol, blockquote, hr')
    );
  }

  function refreshActive() {
    const query = (command: string) => {
      try {
        return document.queryCommandState(command);
      } catch {
        return false;
      }
    };

    setActive({
      bold: query('bold'),
      italic: query('italic'),
      underline: query('underline'),
      strikeThrough: query('strikeThrough'),
      insertUnorderedList: query('insertUnorderedList'),
      insertOrderedList: query('insertOrderedList'),
    });
  }

  function syncFromDom() {
    const editor = editorRef.current;
    if (!editor) return;

    if (isBlank(editor)) {
      if (editor.innerHTML !== '') editor.innerHTML = '';
      lastValueRef.current = '';
      lastHtmlRef.current = '';
      onChange('');
      return;
    }

    const markdown = htmlToMarkdown(editor.innerHTML);
    lastValueRef.current = markdown;
    lastHtmlRef.current = editor.innerHTML;
    onChange(markdown);
  }

  function handleInput() {
    const editor = editorRef.current;
    if (!editor) return;

    if (maxLength && htmlToMarkdown(editor.innerHTML).length > maxLength) {
      editor.innerHTML = lastHtmlRef.current;
      placeCaretAtEnd(editor);
      return;
    }

    syncFromDom();
    refreshActive();
  }

  function run(command: string, commandValue?: string) {
    if (disabled) return;
    const editor = editorRef.current;
    editor?.focus();

    try {
      document.execCommand(command, false, commandValue);
    } catch {
      // A missing browser command must not break the rest of the form.
    }

    handleInput();
  }

  function openLink() {
    const editor = editorRef.current;
    if (!editor) return;

    editor.focus();
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      savedRangeRef.current = selection.getRangeAt(0).cloneRange();
    }

    setLinkValue('https://');
    setLinkOpen(true);
  }

  function applyLink() {
    let url = linkValue.trim();
    if (!url) {
      setLinkOpen(false);
      return;
    }
    if (!/^(https?:\/\/|mailto:|\/|#)/i.test(url)) url = `https://${url}`;

    const editor = editorRef.current;
    editor?.focus();

    const savedRange = savedRangeRef.current;
    if (savedRange) {
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(savedRange);
    }

    try {
      document.execCommand('createLink', false, url);
    } catch {
      // Ignore unsupported command; the toolbar stays open for a retry.
    }

    setLinkOpen(false);
    handleInput();
  }

  function handlePaste(event: ClipboardEvent<HTMLDivElement>) {
    event.preventDefault();
    const html = event.clipboardData.getData('text/html');
    const text = event.clipboardData.getData('text/plain');

    try {
      if (html) {
        // Word, Google Docs and browsers all paste HTML; whitelist it first.
        document.execCommand('insertHTML', false, sanitizeHtml(html));
      } else if (text) {
        document.execCommand('insertHTML', false, escapeHtml(text).replace(/\r?\n/g, '<br>'));
      }
    } catch {
      if (text) document.execCommand('insertText', false, text);
    }

    handleInput();
  }

  const iconSize = 14;

  return (
    <div
      className={[
        'overflow-hidden rounded-lg border border-input bg-background transition-colors',
        'focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30',
        disabled ? 'cursor-not-allowed opacity-60' : '',
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div
        role="toolbar"
        aria-label={lt('{label} formatting', { label })}
        className="flex flex-wrap items-center gap-0.5 border-b border-border bg-muted/30 px-1.5 py-1"
      >
        <ToolButton
          label={lt('Bold')}
          onClick={() => run('bold')}
          disabled={disabled}
          pressed={active.bold}
        >
          <Bold size={iconSize} />
        </ToolButton>
        <ToolButton
          label={lt('Italic')}
          onClick={() => run('italic')}
          disabled={disabled}
          pressed={active.italic}
        >
          <Italic size={iconSize} />
        </ToolButton>
        <ToolButton
          label={lt('Underline')}
          onClick={() => run('underline')}
          disabled={disabled}
          pressed={active.underline}
        >
          <Underline size={iconSize} />
        </ToolButton>
        <ToolButton
          label={lt('Strikethrough')}
          onClick={() => run('strikeThrough')}
          disabled={disabled}
          pressed={active.strikeThrough}
        >
          <Strikethrough size={iconSize} />
        </ToolButton>

        <span aria-hidden="true" className="mx-1 h-5 w-px bg-border" />

        <ToolButton
          label={lt('Paragraph')}
          onClick={() => run('formatBlock', '<p>')}
          disabled={disabled}
        >
          <Pilcrow size={iconSize} />
        </ToolButton>
        <ToolButton
          label={lt('Heading 1')}
          onClick={() => run('formatBlock', '<h1>')}
          disabled={disabled}
        >
          <Heading1 size={iconSize} />
        </ToolButton>
        <ToolButton
          label={lt('Heading 2')}
          onClick={() => run('formatBlock', '<h2>')}
          disabled={disabled}
        >
          <Heading2 size={iconSize} />
        </ToolButton>

        <span aria-hidden="true" className="mx-1 h-5 w-px bg-border" />

        <ToolButton
          label={lt('Bulleted list')}
          onClick={() => run('insertUnorderedList')}
          disabled={disabled}
          pressed={active.insertUnorderedList}
        >
          <List size={iconSize} />
        </ToolButton>
        <ToolButton
          label={lt('Numbered list')}
          onClick={() => run('insertOrderedList')}
          disabled={disabled}
          pressed={active.insertOrderedList}
        >
          <ListOrdered size={iconSize} />
        </ToolButton>
        <ToolButton
          label={lt('Quote')}
          onClick={() => run('formatBlock', '<blockquote>')}
          disabled={disabled}
        >
          <Quote size={iconSize} />
        </ToolButton>
        <ToolButton
          label={lt('Code block')}
          onClick={() => run('formatBlock', '<pre>')}
          disabled={disabled}
        >
          <Code size={iconSize} />
        </ToolButton>
        <ToolButton label={lt('Link')} onClick={openLink} disabled={disabled} pressed={linkOpen}>
          <Link2 size={iconSize} />
        </ToolButton>

        <span aria-hidden="true" className="mx-1 h-5 w-px bg-border" />

        <ToolButton
          label={lt('Clear formatting')}
          onClick={() => {
            run('removeFormat');
            run('formatBlock', '<p>');
          }}
          disabled={disabled}
        >
          <RemoveFormatting size={iconSize} />
        </ToolButton>
        <ToolButton label={lt('Undo')} onClick={() => run('undo')} disabled={disabled}>
          <Undo2 size={iconSize} />
        </ToolButton>
        <ToolButton label={lt('Redo')} onClick={() => run('redo')} disabled={disabled}>
          <Redo2 size={iconSize} />
        </ToolButton>
      </div>

      {linkOpen ? (
        <div className="flex items-center gap-2 border-b border-border bg-muted/20 px-2 py-1.5">
          <input
            ref={linkInputRef}
            type="url"
            value={linkValue}
            onChange={(event) => setLinkValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                event.stopPropagation();
                applyLink();
              }
              if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                setLinkOpen(false);
              }
            }}
            aria-label={lt('Link URL')}
            placeholder="https://example.com"
            className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 text-[12px] text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
          />
          <button
            type="button"
            onClick={applyLink}
            className="h-8 shrink-0 rounded-md bg-primary px-2.5 text-[12px] font-medium text-primary-foreground outline-none transition-colors hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring"
          >
            {lt('Apply')}
          </button>
          <button
            type="button"
            onClick={() => setLinkOpen(false)}
            className="h-8 shrink-0 rounded-md px-2.5 text-[12px] font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            {lt('Cancel')}
          </button>
        </div>
      ) : null}

      <div
        ref={editorRef}
        id={id}
        role="textbox"
        aria-label={label}
        aria-multiline="true"
        aria-disabled={disabled || undefined}
        contentEditable={!disabled}
        suppressContentEditableWarning
        spellCheck
        data-placeholder={placeholder}
        onInput={handleInput}
        onKeyUp={refreshActive}
        onMouseUp={refreshActive}
        onPaste={handlePaste}
        onDrop={(event) => event.preventDefault()}
        onBlur={() => {
          const editor = editorRef.current;
          if (editor && !isBlank(editor)) syncFromDom();
        }}
        className="rich-text-editor rich-text-content min-h-40 w-full px-3 py-2.5 text-sm leading-relaxed text-foreground outline-none"
      />
    </div>
  );
}
