import { Router } from 'express';
import healthRoutes from './healthRoutes.js';
import authRoutes from './authRoutes.js';
import studentRoutes from './studentRoutes.js';
import adminRoutes from './adminRoutes.js';

const router = Router();

router.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to HireTrack API (Phase 3 Job Management)',
    endpoints: {
      health: '/api/health',
      auth: {
        register: '/api/auth/register',
        login: '/api/auth/login',
        me: '/api/auth/me',
      },
      studentAccess: '/api/student/access',
      studentJobs: '/api/student/jobs',
      studentApplications: '/api/student/applications',
      studentInterviews: '/api/student/interviews',
      studentProfile: '/api/student/profile',
      studentAnalytics: '/api/student/analytics/overview',
      adminAccess: '/api/admin/access',
      adminJobs: '/api/admin/jobs',
      adminApplications: '/api/admin/applications',
      adminStudents: '/api/admin/students',
      adminInterviews: '/api/admin/interviews',
      adminAnalytics: '/api/admin/analytics/overview',
    },
  });
});

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/student', studentRoutes);
router.use('/admin', adminRoutes);

export default router;
