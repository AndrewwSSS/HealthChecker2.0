import DOMPurify from 'dompurify';

/**
 * Sanitize a string value to prevent XSS attacks.
 */
export function sanitizeString(value) {
  if (typeof value !== 'string') return value;
  return DOMPurify.sanitize(value, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
}

/**
 * Sanitize an object's string fields recursively.
 */
export function sanitizeObject(obj) {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === 'string') return sanitizeString(obj);
  if (typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeObject);

  const result = {};
  for (const [key, value] of Object.entries(obj)) {
    result[key] = sanitizeObject(value);
  }
  return result;
}

/**
 * Sanitize form data before submission.
 * Skips File instances and numeric/boolean values.
 */
export function sanitizeFormData(data) {
  if (data === null || data === undefined) return data;
  if (data instanceof File) return data;
  if (typeof data === 'string') return sanitizeString(data);
  if (typeof data !== 'object') return data;
  if (Array.isArray(data)) return data.map(sanitizeFormData);

  const result = {};
  for (const [key, value] of Object.entries(data)) {
    result[key] = sanitizeFormData(value);
  }
  return result;
}
