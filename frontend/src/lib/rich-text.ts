import DOMPurify from 'dompurify';
import { marked } from 'marked';
import TurndownService from 'turndown';

/**
 * Rich text for todo descriptions is stored as Markdown.
 *
 * That keeps every existing plain-text description valid, keeps search and the
 * AI endpoints reading normal text, and means nothing has to change on the
 * server. These helpers are the only place that bridges Markdown, HTML and the
 * plain text used by cards and filters.
 */

const ALLOWED_TAGS = [
  'p',
  'br',
  'strong',
  'em',
  'u',
  's',
  'del',
  'code',
  'pre',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'blockquote',
  'a',
  'hr',
];

const ALLOWED_ATTR = ['href', 'title'];

/** Cleans any HTML before it reaches the DOM (display or contentEditable). */
export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i,
  });
}

/** Markdown → sanitized HTML, used for the editor and the read-only preview. */
export function markdownToHtml(markdown: string): string {
  if (!markdown.trim()) return '';

  const html = marked.parse(markdown, {
    async: false,
    breaks: true,
    gfm: true,
  });

  // Links open in a new tab: following one in read-only mode would otherwise
  // navigate away from the dialog and drop unsaved edits. The attributes are
  // constant and safe, so they are added after sanitizing.
  return sanitizeHtml(String(html)).replace(
    /<a /g,
    '<a target="_blank" rel="noreferrer noopener" ',
  );
}

const turndown = new TurndownService({
  headingStyle: 'atx',
  hr: '---',
  bulletListMarker: '-',
  codeBlockStyle: 'fenced',
  emDelimiter: '*',
  strongDelimiter: '**',
  br: '  \n',
});

// Markdown has no underline marker, so keep the small inline HTML tag.
turndown.keep(['u']);

// Browsers wrap lines in <div> while typing; treat them as paragraphs.
turndown.addRule('blockDiv', {
  filter: (node) =>
    node.nodeName === 'DIV' &&
    !node.querySelector('p, ul, ol, blockquote, pre, h1, h2, h3, h4, h5, h6, div'),
  replacement: (content) => (content.trim() ? `\n\n${content}\n\n` : '\n\n'),
});

/** A contentEditable DOM → Markdown. */
export function htmlToMarkdown(html: string): string {
  if (!html.trim()) return '';
  const markdown = turndown.turndown(html).replace(/\n{3,}/g, '\n\n');
  return tidyMarkdown(markdown).trim();
}

/**
 * Turndown pads list markers to keep wrapped content aligned (`-   item`).
 * One space is easier to read in the API and renders identically.
 */
function tidyMarkdown(markdown: string): string {
  let inFence = false;

  return markdown
    .split('\n')
    .map((line) => {
      if (/^\s*```/.test(line)) {
        inFence = !inFence;
        return line;
      }
      if (inFence) return line;
      return line.replace(/^(\s*)([-*+]|\d+[.)])\s+/, '$1$2 ');
    })
    .join('\n');
}

/**
 * A compact single-line version for cards and search. Markdown markers are
 * noise there, and the raw description is still what gets saved.
 */
export function markdownToPlainText(markdown: string): string {
  return markdown
    .replace(/```[^\n]*\n?([\s\S]*?)```/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+[.)]\s+/gm, '')
    .replace(/[`*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
