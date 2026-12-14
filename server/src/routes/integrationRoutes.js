import { Router } from 'express';
import {
  getIntegrationStatus,
  updateIntegrationConfig,
  testIntegrationProvider,
  getSentryIssues,
  linkSentryIssueToBug,
  importSentryIssueAsBug,
  createAndLinkGitHubIssue,
  linkGitHubPullRequest,
  getGitHubPullRequests,
} from '../controllers/integrationController.js';
import { authorizeRoles, protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect, authorizeRoles('developer', 'admin'));
router.get('/status', getIntegrationStatus);
router.post('/config', updateIntegrationConfig);
router.post('/test/:provider', testIntegrationProvider);
router.get('/sentry/issues', getSentryIssues);
router.post('/sentry/link', linkSentryIssueToBug);
router.post('/sentry/import', importSentryIssueAsBug);
router.post('/github/issues', createAndLinkGitHubIssue);
router.post('/github/link-pr', linkGitHubPullRequest);
router.get('/github/pulls', getGitHubPullRequests);

export default router;
