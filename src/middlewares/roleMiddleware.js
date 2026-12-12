/**
 * Middleware de autorización por rol verificado en backend (RF-06, Diseño Arq. §2.2.7).
 */
function requireRole(...rolesPermitidos) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Sesión no iniciada' });
    }
    if (!rolesPermitidos.includes(req.user.rol)) {
      return res.status(403).json({ error: 'No tiene permisos para realizar esta acción' });
    }
    return next();
  };
}

module.exports = { requireRole };
