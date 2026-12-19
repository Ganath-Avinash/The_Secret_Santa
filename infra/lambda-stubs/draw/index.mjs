// Phase 15 placeholder for the "draw" function. Phase 16 replaces it with the real handler.
export const handler = async (event) => ({
  statusCode: 200,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ ok: true, function: 'draw', stub: true }),
})
