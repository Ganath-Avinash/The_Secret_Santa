// Abuse and cost limits. These are the knobs that replace the in-memory rate limiter
// in the Vercel version (security audit S10) and that keep a runaway client from
// spending the free tier. API Gateway enforces them before any Lambda runs.

export const API_THROTTLE = {
  // TODO(human): choose steady-state requests per second and burst size for the whole API.
  rateLimit: 20,
  burstLimit: 40,
}

export const LAMBDA = {
  memoryMb: 256,
  timeoutSeconds: 10,
  drawTimeoutSeconds: 20, // the draw does the most work (retries under exclusions)
  logRetentionDays: 14,
}
