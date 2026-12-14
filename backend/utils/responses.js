/**
 * Structured HTTP response helpers for the Express API.
 */

export function sendError(res, statusCode, error, message, errors = undefined) {
  const payload = {
    success: false,
    error,
    message,
  };

  if (errors !== undefined) {
    payload.errors = errors;
  }

  return res.status(statusCode).json(payload);
}

export function sendSuccess(res, data, statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    data,
  });
}
