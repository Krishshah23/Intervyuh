import { request } from './api';

/** @returns {Promise<{ questions: object[], dueCount: number, total: number }>} */
export const fetchQuestions = (params = {}, signal) => request({ url: '/questions', params, signal });
export const createQuestion = async (payload) => (await request({ method: 'post', url: '/questions', data: payload })).question;
export const updateQuestion = async (id, payload) =>
  (await request({ method: 'patch', url: `/questions/${id}`, data: payload })).question;
export const deleteQuestion = (id) => request({ method: 'delete', url: `/questions/${id}` });
export const reviewQuestion = async (id, grade) =>
  (await request({ method: 'post', url: `/questions/${id}/review`, data: { grade } })).question;
export const generateModelAnswer = async (id) =>
  (await request({ method: 'post', url: `/questions/${id}/model-answer` })).question;
