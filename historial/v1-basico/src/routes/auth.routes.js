const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const router = express.Router();
const { jwtSecret, jwtExpiresIn, adminUsername, adminPassword } = require('../config');
const { doctors } = require('../data/store');

// La contrasena del admin se hashea una sola vez en memoria al levantar el servidor.
const adminPasswordHash = bcrypt.hashSync(adminPassword, 10);

// POST /api/auth/login  { username, password }
// Sirve tanto para el administrador como para los medicos registrados.
router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'username y password son requeridos' });
  }

  // Intento de login como administrador
  if (username === adminUsername) {
    const valid = await bcrypt.compare(password, adminPasswordHash);
    if (!valid) return res.status(401).json({ error: 'Credenciales invalidas' });

    const token = jwt.sign({ id: 'admin', role: 'administrador', username }, jwtSecret, {
      expiresIn: jwtExpiresIn,
    });
    return res.json({ token, role: 'administrador', expiresIn: jwtExpiresIn });
  }

  // Intento de login como medico
  const medico = doctors.find((d) => d.username === username);
  if (!medico) return res.status(401).json({ error: 'Credenciales invalidas' });

  const valid = await bcrypt.compare(password, medico.passwordHash);
  if (!valid) return res.status(401).json({ error: 'Credenciales invalidas' });

  const token = jwt.sign(
    { id: medico.id, role: 'medico', username, nombre: medico.nombre },
    jwtSecret,
    { expiresIn: jwtExpiresIn }
  );
  res.json({ token, role: 'medico', expiresIn: jwtExpiresIn });
});

module.exports = router;
