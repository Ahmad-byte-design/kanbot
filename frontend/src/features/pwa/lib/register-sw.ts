// Kept behind one module so tests can replace the service-worker hook without
// resolving Vite's virtual module.
export { useRegisterSW } from 'virtual:pwa-register/react';
