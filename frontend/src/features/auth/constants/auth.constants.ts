export const AUTH_ROUTES = {
  root: '/',
  projects: '/projects',
  login: '/login',
  register: '/register',
} as const;

export const AUTH_STORAGE_KEY = 'auth-storage';

import { lt } from '../../../i18n';

export const AUTH_MESSAGES = {
  get signInTitle() { return lt('Welcome back'); },
  get signInDescription() { return lt('Sign in to pick up where your sprint left off.'); },
  get signUpTitle() { return lt('Create your account'); },
  get signUpDescription() { return lt('Your board, backlog and AI teammate are one minute away.'); },
  get sessionExpired() { return lt('Your session has expired. Please log in again.'); },
} as const;
