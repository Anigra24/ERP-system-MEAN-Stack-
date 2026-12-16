
const express = require('express');

const {
    createDepartment,
    getDepartments,
    updateDepartment,
    deleteDepartment
} = require('../controllers/departmentController');

const { authenticate, authorize } = require('../middleware/authMiddleware');
const { logActivity } = require('../middleware/activityMiddleware');

const router = express.Router();

router.use(authenticate);
router.use(authorize('Admin'));
router.use(logActivity);

router.route('/')
    .get(getDepartments)
    .post(createDepartment);

router.route('/:id')
    .put(updateDepartment)
    .delete(deleteDepartment);

module.exports = router;
