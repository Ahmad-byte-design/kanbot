import { describe, expect, it } from 'vitest';
import { htmlToMarkdown, markdownToHtml, markdownToPlainText, sanitizeHtml } from './rich-text';

describe('markdownToHtml', () => {
  it('renders the formatting the editor exposes', () => {
    const html = markdownToHtml('# Heading\n\n**bold** and *italic* with `code`');
    expect(html).toContain('<h1>Heading</h1>');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<em>italic</em>');
    expect(html).toContain('<code>code</code>');
  });

  it('renders lists, quotes and links', () => {
    const html = markdownToHtml('- one\n- two\n\n> quoted\n\n[site](https://example.com)');
    expect(html).toContain('<ul>');
    expect(html).toContain('<li>one</li>');
    expect(html).toContain('<blockquote>');
    expect(html).toContain('href="https://example.com"');
  });

  it('opens links in a new tab so the editor is not navigated away', () => {
    const html = markdownToHtml('[site](https://example.com)');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noreferrer noopener"');
  });

  it('keeps single line breaks from typed text', () => {
    expect(markdownToHtml('first\nsecond')).toContain('<br>');
  });

  it('strips scripts and event handlers', () => {
    const html = markdownToHtml('<script>alert(1)</script><img src=x onerror=alert(1)>safe');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onerror');
    expect(html).toContain('safe');
  });
});

describe('htmlToMarkdown', () => {
  it('turns bold and italic back into Markdown', () => {
    expect(htmlToMarkdown('<p>Hello <strong>world</strong></p>')).toBe('Hello **world**');
    expect(htmlToMarkdown('<p><em>soft</em></p>')).toBe('*soft*');
  });

  it('handles lists, headings and quotes', () => {
    expect(htmlToMarkdown('<h2>Plan</h2><ul><li>one</li><li>two</li></ul>')).toBe(
      '## Plan\n\n- one\n- two',
    );
    expect(htmlToMarkdown('<blockquote><p>quoted</p></blockquote>')).toBe('> quoted');
  });

  it('handles the divs browsers create while typing', () => {
    expect(htmlToMarkdown('<div>Line one</div><div>Line two</div>')).toBe(
      'Line one\n\nLine two',
    );
  });

  it('keeps underline as inline HTML', () => {
    expect(htmlToMarkdown('<p><u>under</u></p>')).toBe('<u>under</u>');
  });

  it('round-trips a formatted description', () => {
    const markdown = '## Plan\n\nWrite **this** and *that*\n\n- one\n- two';
    expect(htmlToMarkdown(markdownToHtml(markdown))).toBe(markdown);
  });
});

describe('markdownToPlainText', () => {
  it('removes formatting for cards and search', () => {
    expect(markdownToPlainText('## Plan\n\n**Ship** [the work](https://example.com)\n\n- one')).toBe(
      'Plan Ship the work one',
    );
  });

  it('leaves plain text untouched', () => {
    expect(markdownToPlainText('A calmer way to plan the next release.')).toBe(
      'A calmer way to plan the next release.',
    );
  });
});

describe('sanitizeHtml', () => {
  it('removes unsafe tags and attributes', () => {
    const html = sanitizeHtml('<p onclick="x()">safe</p><iframe src="https://evil.test"></iframe>');
    expect(html).toBe('<p>safe</p>');
  });
});
