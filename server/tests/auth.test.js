import { describe, expect, it } from 'vitest';
import { createInterview, makeApi, registerUser, useTestDb } from './helpers.js';
import { getOutbox } from '../services/mailer.js';
import User from '../models/User.js';
import Interview from '../models/Interview.js';
import Application from '../models/Application.js';
import Question from '../models/Question.js';

useTestDb();
const api = makeApi();

describe('register and login', () => {
  it('registers, logs in, and returns the current user', async () => {
    const reg = await api
      .post('/api/auth/register')
      .send({ name: '  Asha  ', email: ' Asha@Example.COM ', password: 'password123', confirmPassword: 'password123' });
    expect(reg.status).toBe(201);
    expect(reg.body.data.user).toMatchObject({ name: 'Asha', email: 'asha@example.com' });

    const login = await api.post('/api/auth/login').send({ email: 'asha@example.com', password: 'password123' });
    expect(login.status).toBe(200);

    const me = await api.get('/api/auth/me').set('Authorization', `Bearer ${login.body.data.token}`);
    expect(me.body.data.user.email).toBe('asha@example.com');
  });

  it('requires passwords of at least 8 characters', async () => {
    const res = await api.post('/api/auth/register').send({ name: 'A', email: 'a@example.com', password: 'short1' });
    expect(res.status).toBe(400);
    expect(res.body.fieldErrors.password).toMatch(/at least 8/);
  });

  it('rejects a second account with the same email (any casing)', async () => {
    await registerUser(api, { email: 'dup@example.com' });
    const res = await api.post('/api/auth/register').send({ name: 'B', email: 'DUP@example.com', password: 'password123' });
    expect(res.status).toBe(409);
    expect(res.body.fieldErrors.email).toMatch(/already exists/);
  });

  it('returns 400, not 500, for wrongly typed input', async () => {
    const res = await api.post('/api/auth/register').send({ name: 123, email: { $ne: null }, password: ['x'] });
    expect(res.status).toBe(400);
    const login = await api.post('/api/auth/login').send({ email: 'a@example.com', password: { $gt: '' } });
    expect(login.status).toBe(400);
  });

  it('gives the same error for an unknown email and a wrong password', async () => {
    await registerUser(api, { email: 'known@example.com' });
    const unknown = await api.post('/api/auth/login').send({ email: 'nobody@example.com', password: 'password123' });
    const wrong = await api.post('/api/auth/login').send({ email: 'known@example.com', password: 'wrongpass1' });
    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(unknown.body.message).toBe(wrong.body.message);
  });

  it('rejects malformed JSON with a 400', async () => {
    const res = await api.post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
    expect(res.status).toBe(400);
  });

  it('still accepts users whose old password is shorter than the new minimum', async () => {
    const bcrypt = (await import('bcryptjs')).default;
    await User.create({ name: 'Old', email: 'old@example.com', passwordHash: await bcrypt.hash('abc123', 4) });
    const res = await api.post('/api/auth/login').send({ email: 'old@example.com', password: 'abc123' });
    expect(res.status).toBe(200);
  });
});

describe('protected routes', () => {
  it('rejects missing, malformed and forged tokens with 401', async () => {
    expect((await api.get('/api/auth/me')).status).toBe(401);
    expect((await api.get('/api/auth/me').set('Authorization', 'Bearer nope')).status).toBe(401);
    expect((await api.get('/api/interviews').set('Authorization', 'Token abc')).status).toBe(401);
  });
});

describe('account management', () => {
  it('renames the user', async () => {
    const { auth } = await registerUser(api);
    const res = await api.patch('/api/auth/me').set(auth).send({ name: '  New Name ' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.name).toBe('New Name');
  });

  it('changing the password signs out other sessions and issues a new token', async () => {
    const { auth, password } = await registerUser(api);
    const wrong = await api.put('/api/auth/password').set(auth).send({ currentPassword: 'nottheone', newPassword: 'brandnew123' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.fieldErrors.currentPassword).toBeDefined();

    const res = await api.put('/api/auth/password').set(auth).send({ currentPassword: password, newPassword: 'brandnew123' });
    expect(res.status).toBe(200);

    expect((await api.get('/api/auth/me').set(auth)).status).toBe(401);
    expect((await api.get('/api/auth/me').set('Authorization', `Bearer ${res.body.data.token}`)).status).toBe(200);
  });

  it('deletes the account and everything in it after checking the password', async () => {
    const { auth, user, password } = await registerUser(api);
    await createInterview(api, auth);
    const other = await registerUser(api);
    await createInterview(api, other.auth);

    const wrong = await api.delete('/api/auth/me').set(auth).send({ password: 'wrongpass1' });
    expect(wrong.status).toBe(400); // not 401, which would sign the client out

    const res = await api.delete('/api/auth/me').set(auth).send({ password });
    expect(res.status).toBe(200);
    expect(await User.exists({ _id: user.id })).toBeNull();
    expect(await Interview.countDocuments({ userId: user.id })).toBe(0);
    expect(await Application.countDocuments({ userId: user.id })).toBe(0);
    expect(await Question.countDocuments({ userId: user.id })).toBe(0);
    // Other users are untouched.
    expect(await Interview.countDocuments({ userId: other.user.id })).toBe(1);
  });
});

describe('password reset', () => {
  it('emails a single-use link that resets the password and signs out old sessions', async () => {
    const { auth } = await registerUser(api, { email: 'reset@example.com' });

    const res = await api.post('/api/auth/forgot-password').send({ email: 'RESET@example.com' });
    expect(res.status).toBe(200);
    const mail = getOutbox().at(-1);
    expect(mail.to).toBe('reset@example.com');
    const token = mail.text.match(/#token=([\w-]+)/)[1];

    const reset = await api.post('/api/auth/reset-password').send({ token, password: 'freshpass123', confirmPassword: 'freshpass123' });
    expect(reset.status).toBe(200);
    expect(reset.body.data.token).toBeTruthy();

    // Old session is revoked, new password works, link can't be reused.
    expect((await api.get('/api/auth/me').set(auth)).status).toBe(401);
    expect((await api.post('/api/auth/login').send({ email: 'reset@example.com', password: 'freshpass123' })).status).toBe(200);
    expect((await api.post('/api/auth/reset-password').send({ token, password: 'another123' })).status).toBe(400);
  });

  it('answers the same way for unknown emails and sends nothing', async () => {
    const res = await api.post('/api/auth/forgot-password').send({ email: 'ghost@example.com' });
    expect(res.status).toBe(200);
    expect(getOutbox()).toHaveLength(0);
  });

  it('rejects expired links', async () => {
    await registerUser(api, { email: 'late@example.com' });
    await api.post('/api/auth/forgot-password').send({ email: 'late@example.com' });
    const token = getOutbox().at(-1).text.match(/#token=([\w-]+)/)[1];
    await User.updateOne({ email: 'late@example.com' }, { $set: { passwordResetExpiresAt: new Date(Date.now() - 1000) } });

    const res = await api.post('/api/auth/reset-password').send({ token, password: 'freshpass123' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/expired/);
  });

  it('is unavailable in production when no email provider is configured', async () => {
    process.env.NODE_ENV = 'production';
    try {
      const res = await api.post('/api/auth/forgot-password').send({ email: 'a@example.com' });
      expect(res.status).toBe(503);
    } finally {
      process.env.NODE_ENV = 'test';
    }
  });
});
