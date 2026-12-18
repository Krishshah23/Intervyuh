import api, { request } from './api';

export const registerUser = (payload) => request({ method: 'post', url: '/auth/register', data: payload });
export const loginUser = (payload) => request({ method: 'post', url: '/auth/login', data: payload });
export const fetchMe = async () => (await request({ url: '/auth/me' })).user;
export const updateMe = async (payload) => (await request({ method: 'patch', url: '/auth/me', data: payload })).user;
export const changePassword = (payload) => request({ method: 'put', url: '/auth/password', data: payload });
export const resetPassword = (payload) => request({ method: 'post', url: '/auth/reset-password', data: payload });
export const deleteAccount = (payload) => request({ method: 'delete', url: '/auth/me', data: payload });

/** This endpoint replies with a message and no data. */
export async function requestPasswordReset(payload) {
  const res = await api.post('/auth/forgot-password', payload);
  return res.data.message;
}
