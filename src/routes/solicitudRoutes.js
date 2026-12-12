const express = require('express');
const solicitudController = require('../controllers/solicitudController');
const { requireAuth } = require('../middlewares/authMiddleware');
const { requireRole } = require('../middlewares/roleMiddleware');

const router = express.Router();

router.use(requireAuth);

router.get('/', requireRole('RRHH', 'SUPERVISOR', 'EMPLEADO'), solicitudController.listar);
router.post('/', requireRole('EMPLEADO', 'SUPERVISOR'), solicitudController.crear);
router.patch('/:id/resolver', requireRole('RRHH', 'SUPERVISOR'), solicitudController.resolver);

module.exports = router;
