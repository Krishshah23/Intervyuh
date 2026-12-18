import { request } from './api';

export const fetchApplications = async (signal) => (await request({ url: '/applications', signal })).applications;
/** @returns {Promise<{ application, questions }>} */
export const fetchApplication = (id, signal) => request({ url: `/applications/${id}`, signal });
export const updateApplication = (id, payload) => request({ method: 'patch', url: `/applications/${id}`, data: payload });
export const generatePrepQuestions = (id) => request({ method: 'post', url: `/applications/${id}/prep-questions` });
