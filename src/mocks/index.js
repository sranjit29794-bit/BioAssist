export const delay = (ms = 500) => new Promise((resolve) => setTimeout(resolve, ms));

/** Mock latency: 400–800ms, matching the real API's expected feel. */
export const randomDelay = (min = 400, max = 800) =>
  delay(min + Math.random() * (max - min));

export function mockError(detail, status = 400) {
  const error = new Error(detail);
  error.status = status;
  error.detail = detail;
  return error;
}