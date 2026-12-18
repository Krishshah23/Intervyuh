// Central place for environment configuration. Values are read on every
// access (not cached at import time) so tests can adjust process.env.

const DEFAULT_CLIENT_URL = 'http://localhost:5173';
export const DEFAULT_AI_MODEL = 'claude-opus-5-5';

function list(value) {
  return (value || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export const env = {
  get nodeEnv() {
    return process.env.NODE_ENV || 'development';
  },
  get isProduction() {
    return this.nodeEnv === 'production';
  },
  get isTest() {
    return this.nodeEnv === 'test';
  },
  get port() {
    return Number(process.env.PORT) || 5000;
  },
  get mongoUri() {
    return process.env.MONGODB_URI;
  },
  // Comma-separated DNS servers for mongodb+srv lookups, e.g. "8.8.8.8,1.1.1.1".
  get mongoDnsServers() {
    return list(process.env.MONGODB_DNS_SERVERS);
  },
  get jwtSecret() {
    return process.env.JWT_SECRET;
  },
  get jwtExpiresIn() {
    return process.env.JWT_EXPIRES_IN || '7d';
  },
  // Comma-separated list of allowed frontend origins.
  get clientUrls() {
    const urls = list(process.env.CLIENT_URL);
    return urls.length ? urls : [DEFAULT_CLIENT_URL];
  },
  // Public URL of the frontend, used to build links in emails.
  get appUrl() {
    return (process.env.APP_URL || this.clientUrls[0]).replace(/\/+$/, '');
  },
  // How many reverse proxies sit in front of the API (Render, Railway, Fly
  // and Heroku all add one). Needed so rate limiting sees real client IPs.
  get trustProxy() {
    const raw = process.env.TRUST_PROXY;
    if (raw === undefined || raw === '') return this.isProduction ? 1 : false;
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    const n = Number(raw);
    return Number.isInteger(n) ? n : raw;
  },
  get rateLimitDisabled() {
    return process.env.DISABLE_RATE_LIMIT === 'true';
  },

  // ---- AI (Claude) ----
  // The Anthropic SDK reads ANTHROPIC_API_KEY (or an `ant auth login` profile)
  // itself. AI_ENABLED lets you turn AI on when using a profile instead of a
  // key, or force it off.
  get aiEnabled() {
    const flag = process.env.AI_ENABLED;
    if (flag === 'false') return false;
    if (flag === 'true') return true;
    return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
  },
  get aiModel() {
    return process.env.AI_MODEL || DEFAULT_AI_MODEL;
  },

  // ---- Email ----
  get resendApiKey() {
    return process.env.RESEND_API_KEY;
  },
  get emailFrom() {
    return process.env.EMAIL_FROM || 'Interview Journal <onboarding@resend.dev>';
  },
  /**
   * 'resend'   - emails are sent through Resend
   * 'console'  - development only: the email (with its link) is printed to the server log
   * 'disabled' - production without a provider: password reset is unavailable
   */
  get emailMode() {
    if (this.resendApiKey) return 'resend';
    return this.isProduction ? 'disabled' : 'console';
  },
};

/**
 * Fails fast at startup with a readable message instead of failing later on
 * the first login. Returns the list of warnings for non-fatal issues.
 */
export function validateEnv() {
  const errors = [];
  const warnings = [];

  if (!env.mongoUri) errors.push('MONGODB_URI is not set.');

  if (!env.jwtSecret) {
    errors.push('JWT_SECRET is not set.');
  } else if (env.jwtSecret.length < 32) {
    const message = 'JWT_SECRET should be at least 32 characters long.';
    if (env.isProduction) errors.push(message);
    else warnings.push(message);
  } else if (env.jwtSecret === 'change-this-to-a-long-random-string') {
    const message = 'JWT_SECRET still has the example value.';
    if (env.isProduction) errors.push(message);
    else warnings.push(message);
  }

  if (env.isProduction && !process.env.CLIENT_URL) {
    warnings.push(`CLIENT_URL is not set; CORS will only allow ${DEFAULT_CLIENT_URL}.`);
  }
  if (env.emailMode === 'disabled') {
    warnings.push('RESEND_API_KEY is not set; password reset emails are disabled.');
  }

  if (errors.length) {
    const err = new Error(`Invalid configuration:\n  - ${errors.join('\n  - ')}`);
    err.isConfigError = true;
    throw err;
  }
  return warnings;
}
