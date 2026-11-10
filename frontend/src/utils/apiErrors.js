/**
 * A readable message from a failed API request.
 * Field errors come as { field: ["message", ...] }. Anything else (e.g. a server
 * crash page as plain text) gets the fallback, never the raw response.
 */
export function apiErrorMessage(err, fallback) {
  const data = err?.response?.data;
  const isFieldErrors = data && typeof data === 'object' && !Array.isArray(data);
  const messages = isFieldErrors
    ? Object.values(data).flat().filter((m) => typeof m === 'string').join(' ')
    : '';
  return messages || fallback;
}
