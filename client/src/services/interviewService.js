import { request } from './api';

/** @returns {Promise<{ interviews: object[], pagination: { page, limit, total, totalPages } }>} */
export const fetchInterviews = (params = {}, signal) => request({ url: '/interviews', params, signal });

/** @returns {Promise<{ interview, detectedWeaknesses, detectionSource, questions }>} */
export const fetchInterview = (id, signal) => request({ url: `/interviews/${id}`, signal });

export const createInterview = async (payload) => (await request({ method: 'post', url: '/interviews', data: payload })).interview;
export const updateInterview = async (id, payload) =>
  (await request({ method: 'put', url: `/interviews/${id}`, data: payload })).interview;
export const deleteInterview = (id) => request({ method: 'delete', url: `/interviews/${id}` });

export const updateChecklist = async (id, item, done) =>
  (await request({ method: 'put', url: `/interviews/${id}/checklist`, data: { item, done } })).interview;

export const reanalyzeInterview = (id) => request({ method: 'post', url: `/interviews/${id}/analyze` });

export const fetchInsights = (signal) => request({ url: '/insights', signal });
