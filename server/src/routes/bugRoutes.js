import { Router } from 'express';
import {
  createBug,
  listBugs,
  getBugById,
  updateBugStatusOrAssignee,
  analyzeBug,
  reproduceBug,
  preSubmitCustomerAssist,
  runCustomerAssistOnBug,
  customerUpdateStatus,
} from '../controllers/bugController.js';
import {
  updateBugRepoInfo,
  pullBugRepo,
  getBugRepoFiles,
  getBugRepoFileContent,
  saveBugRepoFileContent,
  aiSuggestRepoFileFix,
  commitBugRepoChanges,
} from '../controllers/repoController.js';
import { authorizeRoles, protect } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';

const router = Router();

router.use(protect);

// Pre-submission AI troubleshooter (Customer & Developer)
router.post('/ai-assist', preSubmitCustomerAssist);

router.route('/').get(listBugs).post(upload.array('screenshots', 5), createBug);
router
  .route('/:id')
  .get(getBugById)
  .patch(authorizeRoles('developer', 'admin'), updateBugStatusOrAssignee);

// Customer self-service & repo linking
router.post('/:id/customer-assist', runCustomerAssistOnBug);
router.patch('/:id/customer-status', customerUpdateStatus);
router.patch('/:id/repo', updateBugRepoInfo);

// Developer-only AI triage, Playwright & Git repository workspace
router.post('/:id/analyze', authorizeRoles('developer', 'admin'), analyzeBug);
router.post('/:id/reproduce', authorizeRoles('developer', 'admin'), reproduceBug);
router.post('/:id/repo/pull', authorizeRoles('developer', 'admin'), pullBugRepo);
router.get('/:id/repo/files', authorizeRoles('developer', 'admin'), getBugRepoFiles);
router.get('/:id/repo/file', authorizeRoles('developer', 'admin'), getBugRepoFileContent);
router.put('/:id/repo/file', authorizeRoles('developer', 'admin'), saveBugRepoFileContent);
router.post(
  '/:id/repo/ai-suggest-fix',
  authorizeRoles('developer', 'admin'),
  aiSuggestRepoFileFix
);
router.post('/:id/repo/commit', authorizeRoles('developer', 'admin'), commitBugRepoChanges);

export default router;
