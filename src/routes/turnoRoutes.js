const express = require('express');
const turnoController = require('../controllers/turnoController');
const { requireAuth } = require('../middlewares/authMiddleware');
const { requireRole } = require('../middlewares/roleMiddleware');

const router = express.Router();

router.use(requireAuth);

router.get('/', turnoController.listar);
router.put('/:id', requireRole('RRHH'), turnoController.actualizar);

module.exports = router;
