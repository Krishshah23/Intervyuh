// Runs before every test file, before any app module is imported.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-definitely-long-enough-123';
process.env.DISABLE_RATE_LIMIT = 'true';
process.env.CLIENT_URL = 'http://localhost:5173';
// Never call the real Claude API from tests; AI tests turn this on and use a fake client.
process.env.AI_ENABLED = 'false';
delete process.env.RESEND_API_KEY;
