import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RichTextEditor } from './rich-text-editor';

function Harness({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <RichTextEditor label="Description" value={value} onChange={setValue} />
      <output data-testid="value">{value}</output>
    </>
  );
}

describe('RichTextEditor', () => {
  it('renders stored Markdown as rich content', () => {
    render(<Harness initial={'## Plan\n\nShip **this**'} />);

    const editor = screen.getByRole('textbox', { name: 'Description' });
    expect(editor.querySelector('h2')).toHaveTextContent('Plan');
    expect(editor.querySelector('strong')).toHaveTextContent('this');
  });

  it('exposes the Word-like toolbar and an editable description', () => {
    render(<Harness initial="" />);

    const editor = screen.getByRole('textbox', { name: 'Description' });
    expect(editor).toHaveAttribute('contenteditable', 'true');
    expect(screen.getByRole('toolbar', { name: 'Description formatting' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bold' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bulleted list' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Link' })).toBeInTheDocument();
  });

  it('writes typed plain text back as the value', async () => {
    const user = userEvent.setup();
    render(<Harness initial="" />);

    const editor = screen.getByRole('textbox', { name: 'Description' });
    await user.click(editor);
    await user.keyboard('Write the notes');

    expect(screen.getByTestId('value')).toHaveTextContent('Write the notes');
  });
});
