import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const GITHUB_API_URL = 'https://api.github.com';
const isSet = (v) => Boolean(v && !v.startsWith('your_'));

const getHeaders = () => {
  if (!isSet(env.githubToken)) {
    throw new ApiError(503, 'GITHUB_TOKEN is not configured in server/.env');
  }
  return {
    Authorization: `Bearer ${env.githubToken}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };
};

export const createGitHubIssue = async ({ title, body, labels = ['bug'] }) => {
  if (!isSet(env.githubOwner) || !isSet(env.githubRepo)) {
    throw new ApiError(503, 'GITHUB_OWNER and GITHUB_REPO must be configured in server/.env');
  }

  const url = `${GITHUB_API_URL}/repos/${env.githubOwner}/${env.githubRepo}/issues`;
  const response = await fetch(url, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ title, body, labels }),
  });

  if (!response.ok) {
    throw new ApiError(response.status, `GitHub API error: ${response.status}`);
  }

  return response.json();
};

export const fetchGitHubPullRequests = async (state = 'open') => {
  if (!isSet(env.githubOwner) || !isSet(env.githubRepo)) {
    throw new ApiError(503, 'GITHUB_OWNER and GITHUB_REPO must be configured in server/.env');
  }

  const url = `${GITHUB_API_URL}/repos/${env.githubOwner}/${env.githubRepo}/pulls?state=${state}`;
  const response = await fetch(url, {
    headers: getHeaders(),
  });

  if (!response.ok) {
    throw new ApiError(response.status, `GitHub PR API error: ${response.status}`);
  }

  return response.json();
};
