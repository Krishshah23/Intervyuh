import { env } from '../config/env.js';

/** Public feature flags so the client can hide what this server can't do. */
export function getPublicConfig(req, res) {
  res.json({
    success: true,
    data: {
      aiEnabled: env.aiEnabled,
      emailMode: env.emailMode,
    },
  });
}
