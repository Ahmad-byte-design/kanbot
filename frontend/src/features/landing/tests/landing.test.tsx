import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { useLocaleStore } from '../../../i18n';
import { ar } from '../../../i18n/locales/ar';
import { en } from '../../../i18n/locales/en';
import { useAuthStore } from '../../auth/store/auth.store';
import { LandingPage } from '../pages/landing-page';

function renderLanding() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <LandingPage />
    </MemoryRouter>,
  );
}

const signedInUser = {
  id: 'user-1',
  name: 'Demo Student',
  email: 'demo@kanbot.dev',
  createdAt: '2026-10-02T09:00:00.000Z',
};

describe('landing page', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    useLocaleStore.setState({ locale: 'en' });
  });

  it('shows the hero and guest calls to action', () => {
    renderLanding();

    expect(
      screen.getByRole('heading', { level: 1, name: /Ship the sprint/ }),
    ).toBeInTheDocument();

    for (const link of screen.getAllByRole('link', { name: en['landing.getStarted'] })) {
      expect(link).toHaveAttribute('href', '/register');
    }
    for (const link of screen.getAllByRole('link', { name: en['landing.ctaPrimary'] })) {
      expect(link).toHaveAttribute('href', '/register');
    }
    for (const link of screen.getAllByRole('link', { name: en['landing.signIn'] })) {
      expect(link).toHaveAttribute('href', '/login');
    }
  });

  it('renders the product, feature, workflow, AI and closing sections', () => {
    renderLanding();

    expect(
      screen.getByRole('heading', { level: 2, name: en['landing.featuresTitle'] }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: en['landing.howTitle'] }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: en['landing.aiTitle'] }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: en['landing.finalTitle'] }),
    ).toBeInTheDocument();
    expect(screen.getByText(en['landing.feature1Title'])).toBeInTheDocument();
    expect(screen.getByText(en['landing.step1Title'])).toBeInTheDocument();
    expect(screen.getByText(en['landing.aiBullet1'])).toBeInTheDocument();
  });

  it('points signed-in visitors at their workspace', () => {
    useAuthStore.setState({ user: signedInUser, token: 'token', isAuthenticated: true });
    renderLanding();

    const workspaceLinks = screen.getAllByRole('link', {
      name: en['landing.openWorkspace'],
    });
    expect(workspaceLinks.length).toBeGreaterThan(0);
    for (const link of workspaceLinks) {
      expect(link).toHaveAttribute('href', '/projects');
    }
    expect(
      screen.queryByRole('link', { name: en['landing.getStarted'] }),
    ).not.toBeInTheDocument();
  });

  it('renders Arabic copy when the locale is Arabic', () => {
    useLocaleStore.setState({ locale: 'ar' });
    renderLanding();

    expect(
      screen.getByRole('heading', { level: 1, name: new RegExp(ar['landing.headlineA']) }),
    ).toBeInTheDocument();
    expect(screen.getByText(ar['landing.featuresTitle'])).toBeInTheDocument();
  });
});
