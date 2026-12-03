export { resetDemoData } from "./storage";

export const delay = (ms = 500) => new Promise((resolve) => setTimeout(resolve, ms));

/** Mock latency: 300–600ms, matching the real API's expected feel. */
export const randomDelay = (min = 300, max = 600) =>
  delay(min + Math.random() * (max - min));

export function mockError(detail, status = 400) {
  const error = new Error(detail);
  error.status = status;
  error.detail = detail;
  return error;
}