'use strict';

if (prepararPagina('administrador')) {
  const msg = document.getElementById('msg');
  const pestanas = document.querySelectorAll('.pestanas button');

  // Cada pestana carga sus datos solo al abrirla (cuida el rate limit de 10 peticiones / 5 min)
  const cargadores = { citas: cargarCitas, medicos: cargarMedicos, pacientes: cargarPacientes, sesiones: cargarSesiones };

  for (const boton of pestanas) {
    boton.addEventListener('click', () => {
      for (const b of pestanas) {
        const activa = b === boton;
        b.setAttribute('aria-selected', String(activa));
        document.getElementById(`panel-${b.dataset.panel}`).hidden = !activa;
      }
      mostrarMensaje(msg);
      cargadores[boton.dataset.panel]();
    });
  }

  async function cargarCitas() {
    const r = await pedir('/api/admin/citas');
    if (!r.ok) return mostrarRespuesta(msg, r);
    document.getElementById('tabla-citas').replaceChildren(tabla([
      { titulo: 'Fecha', campo: 'fecha' },
      { titulo: 'Hora', campo: 'hora', sinCorte: true },
      { titulo: 'Paciente', campo: 'pacienteNombre' },
      { titulo: 'Médico', campo: 'medicoNombre' },
      { titulo: 'Síntomas', campo: 'sintomas' },
      { titulo: 'Estado', celda: (c) => {
          const select = el('select', { 'aria-label': 'Estado de la cita' },
            ['pendiente', 'atendida', 'cancelada'].map((e) => el('option', { value: e, texto: e })));
          select.value = c.estado;
          select.addEventListener('change', () => cambiarEstado(c.id, select.value));
          return select;
        } },
      { titulo: '', celda: (c) => el('button', { clase: 'peligro', type: 'button', texto: 'Eliminar', alClick: () => eliminarCita(c.id) }) },
    ], r.datos, 'No hay citas.'));
  }

  async function cambiarEstado(id, estado) {
    const r = await pedir(`/api/admin/citas/${encodeURIComponent(id)}`, { metodo: 'PUT', cuerpo: { estado } });
    mostrarRespuesta(msg, r, `Estado cambiado a ${estado}.`);
    if (!r.ok) cargarCitas();
  }

  async function eliminarCita(id) {
    if (!confirm('¿Eliminar esta cita definitivamente?')) return;
    const r = await pedir(`/api/admin/citas/${encodeURIComponent(id)}`, { metodo: 'DELETE' });
    mostrarRespuesta(msg, r, 'Cita eliminada.');
    if (r.ok) cargarCitas();
  }

  async function cargarMedicos() {
    const r = await pedir('/api/admin/medicos');
    if (!r.ok) return mostrarRespuesta(msg, r);
    document.getElementById('tabla-medicos').replaceChildren(tabla([
      { titulo: 'Nombre', campo: 'nombre' },
      { titulo: 'Especialidad', campo: 'especialidad' },
      { titulo: 'Usuario', campo: 'username' },
      { titulo: '', celda: (m) => el('button', { clase: 'peligro', type: 'button', texto: 'Eliminar', alClick: () => eliminarMedico(m.id) }) },
    ], r.datos, 'No hay médicos.'));
  }

  async function eliminarMedico(id) {
    if (!confirm('¿Eliminar este médico?')) return;
    const r = await pedir(`/api/admin/medicos/${encodeURIComponent(id)}`, { metodo: 'DELETE' });
    mostrarRespuesta(msg, r, 'Médico eliminado.');
    if (r.ok) cargarMedicos();
  }

  const formMedico = document.getElementById('form-medico');
  formMedico.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const datos = datosDeFormulario(formMedico);
    const faltan = ['nombre', 'especialidad', 'username', 'password'].filter((c) => !datos[c]);
    if (faltan.length) return mostrarMensaje(msg, 'error', `Faltan campos: ${faltan.join(', ')}`);
    const errores = validarFront(datos);
    if (errores.length) return mostrarMensaje(msg, 'error', 'Revisa los datos:', errores);
    const r = await pedir('/api/admin/medicos', { metodo: 'POST', cuerpo: datos });
    mostrarRespuesta(msg, r, 'Médico registrado.');
    if (r.ok) {
      formMedico.reset();
      cargarMedicos();
    }
  });

  async function cargarPacientes() {
    const r = await pedir('/api/admin/pacientes');
    if (!r.ok) return mostrarRespuesta(msg, r);
    document.getElementById('tabla-pacientes').replaceChildren(tabla([
      { titulo: 'Nombre', campo: 'nombre' },
      { titulo: 'Usuario', campo: 'username' },
      { titulo: 'NSS', campo: 'nss' },
      { titulo: 'CURP', campo: 'curp' },
      { titulo: 'Teléfono', campo: 'telefono' },
    ], r.datos, 'No hay pacientes.'));
  }

  async function cargarSesiones() {
    const r = await pedir('/api/admin/sesiones');
    if (!r.ok) return mostrarRespuesta(msg, r);
    document.getElementById('tabla-sesiones').replaceChildren(tabla([
      { titulo: 'Usuario', campo: 'username' },
      { titulo: 'Rol', campo: 'rol' },
      { titulo: 'Inicio', celda: (s) => fechaCorta(s.creadaEn) },
      { titulo: 'Última actividad', celda: (s) => fechaCorta(s.ultimaActividad) },
      { titulo: 'Expira', celda: (s) => fechaCorta(s.expiraEn) },
      { titulo: 'IP', campo: 'ip' },
      { titulo: '', celda: (s) => el('button', { clase: 'peligro', type: 'button', texto: 'Revocar', alClick: () => revocar(s.id) }) },
    ], r.datos, 'No hay sesiones abiertas.'));
  }

  async function revocar(id) {
    if (!confirm('¿Revocar esta sesión? Si es la tuya, saldrás del sistema.')) return;
    const r = await pedir(`/api/admin/sesiones/${encodeURIComponent(id)}`, { metodo: 'DELETE' });
    mostrarRespuesta(msg, r, 'Sesión revocada.');
    if (r.ok) cargarSesiones();
  }

  cargarCitas();
}
