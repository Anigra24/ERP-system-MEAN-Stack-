
const express = require('express');

const { getActivityLogs } = require('../controllers/activityController');
const { authenticate, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate);
router.use(authorize('Admin'));

router.get('/', getActivityLogs);

module.exports = router;
