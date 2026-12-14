import dotenv from 'dotenv';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envFilePath = path.resolve(__dirname, '../../.env');

// Resolve server/.env reliably regardless of the current working directory.
dotenv.config({ path: envFilePath });

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/bug_repro_platform',
  jwtSecret: process.env.JWT_SECRET || 'dev_secret_change_me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  sentryAuthToken: process.env.SENTRY_AUTH_TOKEN || '',
  sentryOrg: process.env.SENTRY_ORG || '',
  sentryProject: process.env.SENTRY_PROJECT || '',
  githubToken: process.env.GITHUB_TOKEN || '',
  githubOwner: process.env.GITHUB_OWNER || '',
  githubRepo: process.env.GITHUB_REPO || '',
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',
  resendApiKey: process.env.RESEND_API_KEY || '',
  emailFrom: process.env.EMAIL_FROM || 'onboarding@resend.dev',
};

const ENV_KEY_MAP = {
  geminiApiKey: 'GEMINI_API_KEY',
  geminiModel: 'GEMINI_MODEL',
  sentryAuthToken: 'SENTRY_AUTH_TOKEN',
  sentryOrg: 'SENTRY_ORG',
  sentryProject: 'SENTRY_PROJECT',
  githubToken: 'GITHUB_TOKEN',
  githubOwner: 'GITHUB_OWNER',
  githubRepo: 'GITHUB_REPO',
  cloudinaryCloudName: 'CLOUDINARY_CLOUD_NAME',
  cloudinaryApiKey: 'CLOUDINARY_API_KEY',
  cloudinaryApiSecret: 'CLOUDINARY_API_SECRET',
  resendApiKey: 'RESEND_API_KEY',
  emailFrom: 'EMAIL_FROM',
};

export const updateRuntimeEnv = async (updates = {}) => {
  const envFileUpdates = {};

  for (const [prop, envVar] of Object.entries(ENV_KEY_MAP)) {
    const rawValue = updates[prop];
    if (typeof rawValue === 'string' && rawValue.trim() !== '') {
      const cleaned = rawValue.trim();
      env[prop] = cleaned;
      process.env[envVar] = cleaned;
      envFileUpdates[envVar] = cleaned;
    }
  }

  if (Object.keys(envFileUpdates).length === 0) return;

  let content = '';
  try {
    content = await fs.readFile(envFilePath, 'utf8');
  } catch {
    content = '';
  }

  const lines = content ? content.split(/\r?\n/) : [];
  const seen = new Set();

  const updatedLines = lines.map((line) => {
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) return line;
    const key = line.slice(0, eqIndex).trim();
    if (Object.prototype.hasOwnProperty.call(envFileUpdates, key)) {
      seen.add(key);
      return `${key}=${envFileUpdates[key]}`;
    }
    return line;
  });

  for (const [key, val] of Object.entries(envFileUpdates)) {
    if (!seen.has(key)) {
      updatedLines.push(`${key}=${val}`);
    }
  }

  await fs.writeFile(envFilePath, updatedLines.join('\n'), 'utf8');
};
