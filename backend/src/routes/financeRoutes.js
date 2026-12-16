
const express = require('express');

const {
    createTransaction,
    getTransactions,
    updateTransaction,
    deleteTransaction,
    getFinancialReport
} = require('../controllers/financeController');

const { authenticate, authorize } = require('../middleware/authMiddleware');
const { logActivity } = require('../middleware/activityMiddleware');

const router = express.Router();

router.use(authenticate);
router.use(authorize('Admin'));
router.use(logActivity);

router.get('/report', getFinancialReport);

router.route('/')
    .get(getTransactions)
    .post(createTransaction);

router.route('/:id')
    .put(updateTransaction)
    .delete(deleteTransaction);

module.exports = router;
