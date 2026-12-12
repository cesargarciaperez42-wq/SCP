const express = require('express');
const empleadoController = require('../controllers/empleadoController');
const { requireAuth } = require('../middlewares/authMiddleware');
const { requireRole } = require('../middlewares/roleMiddleware');

const router = express.Router();

router.use(requireAuth);

router.get('/mi-expediente', requireRole('EMPLEADO'), empleadoController.miExpediente);
router.get('/departamentos', empleadoController.departamentos);

router.get('/', requireRole('RRHH', 'SUPERVISOR'), empleadoController.listar);
router.post('/', requireRole('RRHH'), empleadoController.crear);

router.get('/:id', requireRole('RRHH', 'SUPERVISOR', 'EMPLEADO'), empleadoController.obtener);
router.get('/:id/incidencias', requireRole('RRHH', 'SUPERVISOR', 'EMPLEADO'), empleadoController.incidencias);
router.put('/:id', requireRole('RRHH'), empleadoController.actualizar);
router.patch('/:id/baja', requireRole('RRHH'), empleadoController.darDeBaja);
router.patch('/:id/desbloquear', requireRole('RRHH'), empleadoController.desbloquear);

module.exports = router;
