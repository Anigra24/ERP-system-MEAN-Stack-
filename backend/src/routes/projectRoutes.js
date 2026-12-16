
const express = require('express');

const {
    createProject,
    getProjects,
    getProjectById,
    updateProject,
    deleteProject,
    updateProjectProgress
} = require('../controllers/projectController');

const {
    getProjectOptions
} = require('../controllers/projectOptionsController');

const {
    authenticate,
    authorize
} = require('../middleware/authMiddleware');

const { logActivity } = require('../middleware/activityMiddleware');

const router = express.Router();

router.use(authenticate);
router.use(logActivity);

router.get(
    '/options',
    authorize('Admin', 'Manager'),
    getProjectOptions
);

router.route('/')
    .get(getProjects)
    .post(authorize('Admin', 'Manager'), createProject);

router.patch('/:id/progress', updateProjectProgress);

router.route('/:id')
    .get(getProjectById)
    .put(authorize('Admin', 'Manager'), updateProject)
    .delete(authorize('Admin', 'Manager'), deleteProject);

module.exports = router;
