const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { port } = require('./src/config');

const authRoutes = require('./src/routes/auth.routes');
const patientRoutes = require('./src/routes/patient.routes');
const doctorRoutes = require('./src/routes/doctor.routes');
const adminRoutes = require('./src/routes/admin.routes');

const app = express();

app.use(cors());
app.use(morgan('dev'));
app.use(express.json());
app.use(express.static('public')); // sirve una pagina de demo en /paciente-demo.html

app.get('/', (req, res) => {
  res.json({ mensaje: 'API de Citas Medicas activa' });
});

app.use('/api/auth', authRoutes);       // login de medico/administrador
app.use('/api/pacientes', patientRoutes); // solicitar citas (publico)
app.use('/api/medico', doctorRoutes);    // consultar/liberar citas del dia
app.use('/api/admin', adminRoutes);      // CRUD de citas + gestion de medicos

app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Manejador de errores generico
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

app.listen(port, () => {
  console.log(`Servidor escuchando en http://localhost:${port}`);
});
