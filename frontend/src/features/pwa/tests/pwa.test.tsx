import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { en } from '../../../i18n/locales/en';

const serviceWorker = vi.hoisted(() => ({
  needRefresh: false,
  offlineReady: false,
  updateServiceWorker: vi.fn(),
  setNeedRefresh: vi.fn(),
  setOfflineReady: vi.fn(),
}));

// Keep Vite's virtual PWA module out of the test runner.
vi.mock('../lib/register-sw', () => ({
  useRegisterSW: () => ({
    needRefresh: [serviceWorker.needRefresh, serviceWorker.setNeedRefresh],
    offlineReady: [serviceWorker.offlineReady, serviceWorker.setOfflineReady],
    updateServiceWorker: serviceWorker.updateServiceWorker,
  }),
}));

import { InstallAppButton } from '../components/install-app-button';
import { PwaStatus } from '../components/pwa-status';

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', {
    configurable: true,
    get: () => value,
  });
}

describe('PWA status', () => {
  beforeEach(() => {
    serviceWorker.needRefresh = false;
    serviceWorker.offlineReady = false;
    serviceWorker.updateServiceWorker.mockClear();
    serviceWorker.setNeedRefresh.mockClear();
    serviceWorker.setOfflineReady.mockClear();
    setOnline(true);
  });

  it('shows an offline banner until the connection returns', () => {
    setOnline(false);
    render(<PwaStatus />);

    expect(screen.getByText(en['pwa.offline'])).toBeInTheDocument();

    setOnline(true);
    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    expect(screen.queryByText(en['pwa.offline'])).not.toBeInTheDocument();
  });

  it('offers a reload when a new version is waiting', async () => {
    serviceWorker.needRefresh = true;
    const user = userEvent.setup();
    render(<PwaStatus />);

    expect(screen.getByText(en['pwa.updateTitle'])).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: en['pwa.reload'] }));

    expect(serviceWorker.updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it('announces the app is ready offline and lets the user dismiss it', async () => {
    serviceWorker.offlineReady = true;
    const user = userEvent.setup();
    render(<PwaStatus />);

    expect(screen.getByText(en['pwa.offlineReady'])).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: en['pwa.dismiss'] }));

    expect(serviceWorker.setOfflineReady).toHaveBeenCalledWith(false);
  });
});

describe('install button', () => {
  it('installs through the captured browser prompt', async () => {
    const prompt = vi.fn().mockResolvedValue(undefined);
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'accepted' as const, platform: 'web' }),
    });

    const user = userEvent.setup();
    render(<InstallAppButton compact />);

    act(() => {
      window.dispatchEvent(event);
    });

    await user.click(await screen.findByRole('button', { name: en['pwa.install'] }));

    expect(prompt).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: en['pwa.install'] })).not.toBeInTheDocument();
  });
});
