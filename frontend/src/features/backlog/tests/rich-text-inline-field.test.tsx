import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RichTextInlineField } from '../components/rich-text-inline-field';

function Harness({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <RichTextInlineField label="Description" value={value} onChange={setValue} />
      <output data-testid="value">{value}</output>
    </>
  );
}

describe('RichTextInlineField', () => {
  it('shows Markdown as formatted text until it is opened', () => {
    render(<Harness initial={'## Plan\n\nShip **this**'} />);

    const preview = screen.getByTitle('Double-click to write');
    expect(preview.querySelector('h2')).toHaveTextContent('Plan');
    expect(preview.querySelector('strong')).toHaveTextContent('this');
    expect(screen.queryByRole('textbox', { name: 'Description' })).not.toBeInTheDocument();
  });

  it('opens the Word-like editor on double-click', async () => {
    render(<Harness initial="Sketch the flow." />);

    fireEvent.doubleClick(screen.getByTitle('Double-click to write'));

    expect(await screen.findByRole('textbox', { name: 'Description' })).toBeInTheDocument();
    expect(screen.getByRole('toolbar', { name: 'Description formatting' })).toBeInTheDocument();
  });

  it('opens the editor from the pencil button', async () => {
    const user = userEvent.setup();
    render(<Harness initial="Sketch the flow." />);

    await user.click(screen.getByRole('button', { name: 'Edit Description' }));

    expect(await screen.findByRole('textbox', { name: 'Description' })).toBeInTheDocument();
  });

  it('restores the value from when editing began on Escape', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<RichTextInlineField label="Description" value="Original" onChange={onChange} />);

    fireEvent.doubleClick(screen.getByTitle('Double-click to write'));
    await user.keyboard('{Escape}');

    expect(onChange).toHaveBeenCalledWith('Original');
    expect(screen.getByTitle('Double-click to write')).toHaveTextContent('Original');
  });

  it('closes the editor with the Done button', async () => {
    const user = userEvent.setup();
    render(<Harness initial="Keep me" />);

    fireEvent.doubleClick(screen.getByTitle('Double-click to write'));
    await user.click(await screen.findByRole('button', { name: 'Done' }));

    expect(screen.queryByRole('textbox', { name: 'Description' })).not.toBeInTheDocument();
    expect(screen.getByTitle('Double-click to write')).toHaveTextContent('Keep me');
  });

  it('shows the empty hint for a blank description', () => {
    render(<Harness initial="   " />);

    expect(screen.getByText('No description yet. Double-click to add one.')).toBeInTheDocument();
  });
});
