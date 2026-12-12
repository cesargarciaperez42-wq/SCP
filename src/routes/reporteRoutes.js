const express = require('express');
const reporteController = require('../controllers/reporteController');
const { requireAuth } = require('../middlewares/authMiddleware');
const { requireRole } = require('../middlewares/roleMiddleware');

const router = express.Router();

router.use(requireAuth);
router.use(requireRole('RRHH'));

router.get('/', reporteController.generar);
router.get('/pdf', reporteController.exportarPdf);

module.exports = router;
