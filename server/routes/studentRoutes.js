import { Router } from 'express';
import { protect, requireStudent } from '../middleware/authMiddleware.js';
import {
  applyForJob,
  getStudentApplications,
  getStudentJobById,
  getStudentJobs,
  getStudentProfile,
  updateStudentProfile,
} from '../controllers/studentController.js';
import { getStudentAnalyticsOverview } from '../controllers/analyticsController.js';
import { getStudentInterviews } from '../controllers/interviewController.js';

const router = Router();

router.use(protect, requireStudent);

/**
 * GET /api/student/access
 * Role-protected verification endpoint confirming student-only authorization.
 */
router.get('/access', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Student access verified.',
    role: req.user.role,
    userId: req.user._id,
  });
});

// Student Job Browsing & Application APIs (Phase 3, Stage 3)
router.get('/jobs', getStudentJobs);
router.get('/jobs/:jobId', getStudentJobById);
router.post('/jobs/:jobId/apply', applyForJob);
router.get('/applications', getStudentApplications);

// Student Analytics API (Phase 3, Stage 5)
router.get('/analytics/overview', getStudentAnalyticsOverview);

// Student Interview Schedule API (Phase 4, Stage 3)
router.get('/interviews', getStudentInterviews);

// Student Profile APIs (Phase 4, Stage 4)
router.get('/profile', getStudentProfile);
router.put('/profile', updateStudentProfile);

export default router;
