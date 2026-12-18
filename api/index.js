import { handleApi } from './_lib/router.js';

// One serverless function for the whole API (Vercel's free plan caps the number of functions).
// vercel.json rewrites every /api/* path to this file.
export default handleApi;
