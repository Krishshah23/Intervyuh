import { request } from './api';

/** @returns {Promise<{ aiEnabled: boolean, emailMode: 'resend' | 'console' | 'disabled' }>} */
export const fetchConfig = (signal) => request({ url: '/config', signal });

/** Everything the user has stored, for backups and the CSV export. */
export const fetchExport = () => request({ url: '/export' });
