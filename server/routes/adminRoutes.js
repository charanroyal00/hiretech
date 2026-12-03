import { Router } from 'express';
import { protect, requireAdmin } from '../middleware/authMiddleware.js';
import {
  createAdminJob,
  getAdminJobById,
  getAdminJobs,
  softDeleteAdminJob,
  updateAdminJob,
  updateAdminJobStatus,
} from '../controllers/jobController.js';
import {
  getAdminAnalyticsOverview,
  getAdminApplicationAnalytics,
  getAdminDepartmentAnalytics,
  getAdminJobAnalytics,
} from '../controllers/analyticsController.js';
import {
  getAdminApplicationById,
  getAdminApplications,
  updateAdminApplicationStatus,
} from '../controllers/adminApplicationController.js';
import {
  getAdminStudentById,
  getAdminStudents,
} from '../controllers/adminStudentController.js';
import {
  cancelAdminInterview,
  getAdminInterviewById,
  getAdminInterviews,
  scheduleAdminInterview,
  updateAdminInterview,
  updateAdminInterviewStatus,
} from '../controllers/interviewController.js';

const router = Router();

router.use(protect, requireAdmin);

/**
 * GET /api/admin/access
 * Role-protected verification endpoint confirming admin-only authorization.
 */
router.get('/access', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Admin access verified.',
    role: req.user.role,
    userId: req.user._id,
  });
});

// Admin Job Management APIs (Phase 3, Stage 2)
router.route('/jobs').get(getAdminJobs).post(createAdminJob);
router
  .route('/jobs/:jobId')
  .get(getAdminJobById)
  .put(updateAdminJob)
  .delete(softDeleteAdminJob);
router.patch('/jobs/:jobId/status', updateAdminJobStatus);

// Admin Analytics APIs (Phase 3, Stage 5)
router.get('/analytics/overview', getAdminAnalyticsOverview);
router.get('/analytics/applications', getAdminApplicationAnalytics);
router.get('/analytics/departments', getAdminDepartmentAnalytics);
router.get('/analytics/jobs', getAdminJobAnalytics);

// Admin Application Management APIs (Phase 4, Stage 1)
router.get('/applications', getAdminApplications);
router.get('/applications/:applicationId', getAdminApplicationById);
router.patch('/applications/:applicationId/status', updateAdminApplicationStatus);

// Admin Student Directory APIs (Phase 4, Stage 2)
router.get('/students', getAdminStudents);
router.get('/students/:studentId', getAdminStudentById);

// Admin Interview Management APIs (Phase 4, Stage 3)
router.get('/interviews', getAdminInterviews);
router.post('/interviews', scheduleAdminInterview);
router.get('/interviews/:interviewId', getAdminInterviewById);
router.put('/interviews/:interviewId', updateAdminInterview);
router.patch('/interviews/:interviewId/status', updateAdminInterviewStatus);
router.delete('/interviews/:interviewId', cancelAdminInterview);

export default router;
