// Tiny helpers so every endpoint answers JSON the same way and never leaks internals.
export function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

export function allow(req, res, methods) {
  if (methods.includes(req.method)) return true;
  res.setHeader('Allow', methods.join(', '));
  json(res, 405, { error: 'method_not_allowed' });
  return false;
}

// Wrap a handler: catches errors, logs server side, returns a generic 500.
export function handler(fn) {
  return async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      console.error(err);
      if (!res.writableEnded) json(res, 500, { error: 'server_error' });
    }
  };
}
