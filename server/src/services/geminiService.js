import { GoogleGenAI, Type } from '@google/genai';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const VALID_SEVERITIES = new Set(['low', 'medium', 'high', 'critical']);
const FALLBACK_MODELS = ['gemini-flash-latest', 'gemini-3-flash-preview'];

const getClient = () => {
  if (!env.geminiApiKey || env.geminiApiKey.startsWith('your_')) {
    throw new ApiError(503, 'GEMINI_API_KEY is not configured in server/.env');
  }
  return new GoogleGenAI({ apiKey: env.geminiApiKey });
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const generateWithFallback = async (ai, { contents, config }) => {
  const models = [
    env.geminiModel,
    ...FALLBACK_MODELS.filter((m) => m !== env.geminiModel),
  ];

  let lastError;
  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        return await ai.models.generateContent({ model, contents, config });
      } catch (error) {
        lastError = error;
        const msg = String(error?.message || '');
        const isTransient =
          error?.status === 503 ||
          error?.status === 429 ||
          msg.includes('503') ||
          msg.includes('UNAVAILABLE');
        if (!isTransient) {
          throw error;
        }
        await sleep(600 * (attempt + 1));
      }
    }
  }
  throw lastError;
};

/**
 * Analyze, classify, summarize a bug report and suggest debugging steps
 * plus potentially related existing bugs using Google Gemini structured JSON output.
 */
export const analyzeBugWithGemini = async (bug, candidateBugs = []) => {
  const ai = getClient();

  const validCandidateIds = new Set(candidateBugs.map((item) => String(item._id)));
  const candidateContext = candidateBugs.map((item) => ({
    id: String(item._id),
    title: item.title,
    category: item.category,
    severity: item.severity,
    summary: item.aiAnalysis?.summary || item.description.slice(0, 160),
  }));

  const prompt = [
    'Analyze the following software bug report and produce structured triage guidance.',
    `Title: ${bug.title}`,
    `Description: ${bug.description}`,
    `Target URL: ${bug.targetUrl || 'N/A'}`,
    `Browser Info: ${JSON.stringify(bug.browserInfo || {})}`,
    `Console Errors: ${JSON.stringify(bug.consoleErrors || [])}`,
    `Network Logs: ${JSON.stringify(bug.networkLogs || [])}`,
    `Reproduction Steps: ${JSON.stringify(bug.reproductionSteps || [])}`,
    `Candidate Existing Bugs: ${JSON.stringify(candidateContext)}`,
  ].join('\n');

  try {
    const response = await generateWithFallback(ai, {
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseJsonSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description: 'Concise 1-2 sentence technical summary of the bug.',
            },
            classifiedCategory: {
              type: Type.STRING,
              description:
                'Category such as UI/Layout, API/Network, Auth, State/Logic, Performance, or Database.',
            },
            suggestedSeverity: {
              type: Type.STRING,
              description: 'One of: low, medium, high, critical.',
            },
            probableRootCause: {
              type: Type.STRING,
              description: 'Most likely technical root cause based on logs and steps.',
            },
            debuggingSteps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Actionable step-by-step debugging checklist for developers.',
            },
            relatedBugIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'IDs from Candidate Existing Bugs that appear related.',
            },
          },
          propertyOrdering: [
            'summary',
            'classifiedCategory',
            'suggestedSeverity',
            'probableRootCause',
            'debuggingSteps',
            'relatedBugIds',
          ],
        },
      },
    });

    const parsed = JSON.parse(response.text);
    const normalizedSeverity = String(parsed.suggestedSeverity || '').toLowerCase();

    return {
      summary: parsed.summary || '',
      classifiedCategory: parsed.classifiedCategory || 'uncategorized',
      suggestedSeverity: VALID_SEVERITIES.has(normalizedSeverity)
        ? normalizedSeverity
        : bug.severity || 'medium',
      probableRootCause: parsed.probableRootCause || '',
      debuggingSteps: Array.isArray(parsed.debuggingSteps) ? parsed.debuggingSteps : [],
      relatedBugIds: Array.isArray(parsed.relatedBugIds)
        ? parsed.relatedBugIds.filter((id) => validCandidateIds.has(String(id)))
        : [],
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(502, `Gemini API error: ${error.message}`);
  }
};

/**
 * Customer-facing AI troubleshooting assistant for small issues or pre-submission self-help.
 */
export const customerQuickAssistWithGemini = async ({
  title,
  description,
  targetUrl = '',
  consoleErrors = [],
  question = '',
}) => {
  const ai = getClient();

  const prompt = [
    'You are a friendly software support AI helping a customer troubleshoot a problem.',
    'Determine whether this looks like a small client-side or user-solvable issue (e.g., browser cache, cookies, ad-blocker, typo, missing field, session timeout, network retry) OR a real application bug that a developer must fix in code.',
    'Keep quickFixSteps practical, non-technical, and concise for an end user.',
    `Title: ${title || 'Untitled issue'}`,
    `Description: ${description || ''}`,
    `Target URL: ${targetUrl || 'N/A'}`,
    `Console Errors: ${JSON.stringify(consoleErrors || [])}`,
    question ? `Customer Follow-up Question: ${question}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const response = await generateWithFallback(ai, {
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseJsonSchema: {
          type: Type.OBJECT,
          properties: {
            canSelfResolve: {
              type: Type.BOOLEAN,
              description: 'True if user troubleshooting steps might solve this without developer code changes.',
            },
            summary: {
              type: Type.STRING,
              description: 'Clear 1-2 sentence explanation in plain customer-friendly language.',
            },
            quickFixSteps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 to 5 simple steps the customer can try right now.',
            },
            developerNeededReason: {
              type: Type.STRING,
              description: 'If a developer is needed, briefly explain why.',
            },
            suggestedSeverity: {
              type: Type.STRING,
              description: 'One of: low, medium, high, critical.',
            },
            answer: {
              type: Type.STRING,
              description: 'Direct answer to the customer follow-up question if one was asked.',
            },
          },
          propertyOrdering: [
            'canSelfResolve',
            'summary',
            'quickFixSteps',
            'developerNeededReason',
            'suggestedSeverity',
            'answer',
          ],
        },
      },
    });

    const parsed = JSON.parse(response.text);
    const normalizedSeverity = String(parsed.suggestedSeverity || '').toLowerCase();

    return {
      canSelfResolve: Boolean(parsed.canSelfResolve),
      summary: parsed.summary || '',
      quickFixSteps: Array.isArray(parsed.quickFixSteps) ? parsed.quickFixSteps : [],
      developerNeededReason: parsed.developerNeededReason || '',
      suggestedSeverity: VALID_SEVERITIES.has(normalizedSeverity)
        ? normalizedSeverity
        : 'medium',
      answer: parsed.answer || '',
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(502, `Gemini API error: ${error.message}`);
  }
};

/**
 * Developer-facing AI code fix generator for a specific file inside a pulled GitHub repository.
 */
export const suggestCodeFixWithGemini = async ({ bug, filePath, fileContent }) => {
  const ai = getClient();

  const prompt = [
    'You are a senior software engineer fixing a reported bug in a repository file.',
    'Return a brief explanation and the complete updated file content with minimal, clean changes.',
    `Bug Title: ${bug.title}`,
    `Bug Description: ${bug.description}`,
    `Console Errors: ${JSON.stringify(bug.consoleErrors || [])}`,
    `AI Root Cause: ${bug.aiAnalysis?.probableRootCause || 'N/A'}`,
    `File Path: ${filePath}`,
    '--- FILE CONTENT START ---',
    fileContent.slice(0, 24000),
    '--- FILE CONTENT END ---',
  ].join('\n');

  try {
    const response = await generateWithFallback(ai, {
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseJsonSchema: {
          type: Type.OBJECT,
          properties: {
            explanation: {
              type: Type.STRING,
              description: 'Short explanation of what was changed to fix the bug.',
            },
            commitMessage: {
              type: Type.STRING,
              description: 'Concise conventional commit message (e.g., fix: guard null coupon input).',
            },
            fixedContent: {
              type: Type.STRING,
              description: 'The complete updated content for the file.',
            },
          },
          propertyOrdering: ['explanation', 'commitMessage', 'fixedContent'],
        },
      },
    });

    return JSON.parse(response.text);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(502, `Gemini API error: ${error.message}`);
  }
};
