const express = require('express');
const asistenciaController = require('../controllers/asistenciaController');
const { requireAuth } = require('../middlewares/authMiddleware');
const { requireRole } = require('../middlewares/roleMiddleware');

const router = express.Router();

router.use(requireAuth);

router.get('/dashboard', requireRole('RRHH'), asistenciaController.dashboard);
router.get('/pase-lista', requireRole('SUPERVISOR'), asistenciaController.paseLista);
router.post('/', requireRole('SUPERVISOR'), asistenciaController.registrar);
router.put('/:id', requireRole('SUPERVISOR'), asistenciaController.corregir);

module.exports = router;
