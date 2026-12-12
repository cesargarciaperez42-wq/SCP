const env = require('../config/env');
const authService = require('../services/authService');

async function login(req, res, next) {
  try {
    const { usuario, contrasena } = req.body || {};
    const result = await authService.login(usuario, contrasena);
    res.cookie('scp_token', result.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.cookieSecure,
      maxAge: 8 * 60 * 60 * 1000,
    });
    res.json({ usuario: result.usuario });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res) {
  res.clearCookie('scp_token');
  res.json({ mensaje: 'Sesión cerrada correctamente' });
}

async function me(req, res) {
  res.json({ usuario: req.user });
}

module.exports = { login, logout, me };
