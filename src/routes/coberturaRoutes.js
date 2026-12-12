const express = require('express');
const coberturaController = require('../controllers/coberturaController');
const { requireAuth } = require('../middlewares/authMiddleware');
const { requireRole } = require('../middlewares/roleMiddleware');

const router = express.Router();

router.use(requireAuth);
router.use(requireRole('SUPERVISOR'));

router.get('/disponibles', coberturaController.disponibles);
router.post('/', coberturaController.asignar);

module.exports = router;
