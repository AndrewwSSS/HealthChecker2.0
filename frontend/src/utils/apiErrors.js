const strings = (list) => list.filter((m) => typeof m === 'string');

/**
 * A readable message from a failed API request. The API sends errors as
 *   { field: ["message", ...] }, { detail: "message" } or ["message", ...].
 * Anything else (e.g. a server crash page as plain text) gets the fallback,
 * never the raw response.
 */
export function apiErrorMessage(err, fallback) {
  const data = err?.response?.data;
  let messages = [];
  if (Array.isArray(data)) messages = strings(data);
  else if (data && typeof data === 'object') messages = strings(Object.values(data).flat());
  return messages.join(' ') || fallback;
}
