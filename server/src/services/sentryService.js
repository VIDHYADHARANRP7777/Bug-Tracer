import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const SENTRY_BASE_URL = 'https://sentry.io/api/0';
const isSet = (v) => Boolean(v && !v.startsWith('your_'));

/**
 * Fetch recent Sentry issues or latest error event details with stack trace.
 */
export const fetchSentryIssues = async () => {
  if (!isSet(env.sentryAuthToken) || !isSet(env.sentryOrg) || !isSet(env.sentryProject)) {
    throw new ApiError(503, 'Sentry configuration is incomplete in server/.env');
  }

  const url = `${SENTRY_BASE_URL}/projects/${env.sentryOrg}/${env.sentryProject}/issues/`;
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${env.sentryAuthToken}`,
    },
  });

  if (!response.ok) {
    throw new ApiError(response.status, `Sentry API error: ${response.status}`);
  }

  return response.json();
};

export const fetchSentryIssueLatestEvent = async (issueId) => {
  if (!isSet(env.sentryAuthToken)) {
    throw new ApiError(503, 'SENTRY_AUTH_TOKEN is not configured in server/.env');
  }

  const url = `${SENTRY_BASE_URL}/issues/${issueId}/events/latest/`;
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${env.sentryAuthToken}`,
    },
  });

  if (!response.ok) {
    throw new ApiError(response.status, `Sentry event API error: ${response.status}`);
  }

  return response.json();
};
