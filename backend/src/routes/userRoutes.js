
const express = require('express');

const {
    getUsers,
    getUserById,
    updateUser,
    deleteUser
} = require('../controllers/userController');

const { authenticate, authorize } = require('../middleware/authMiddleware');
const { logActivity } = require('../middleware/activityMiddleware');

const router = express.Router();

router.use(authenticate);
router.use(logActivity);

router.get('/', authorize('Admin'), getUsers);
router.get('/:id', getUserById);
router.put('/:id', updateUser);
router.delete('/:id', authorize('Admin'), deleteUser);

module.exports = router;
