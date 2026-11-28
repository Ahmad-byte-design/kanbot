import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CopyTokenButton } from '../components/copy-token-button';
import { useAuthStore } from '../../auth/store/auth.store';
import { useLocaleStore } from '../../../i18n/locale.store';

describe('CopyTokenButton', () => {
  const writeText = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    localStorage.clear();
    useLocaleStore.setState({ locale: 'en' });
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    writeText.mockClear();
  });

  it('copies the full Authorization value from the signed-in token', async () => {
    useAuthStore.setState({ token: 'jwt-token' });
    render(<CopyTokenButton />);

    fireEvent.click(screen.getByRole('button', { name: 'Copy token' }));

    expect(writeText).toHaveBeenCalledWith('Bearer jwt-token');
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
  });

  it('asks the user to sign in when there is no token', () => {
    render(<CopyTokenButton />);

    const button = screen.getByRole('button', { name: 'Sign in to Kanbot first' });
    expect(button).toBeDisabled();
    expect(writeText).not.toHaveBeenCalled();
  });
});
