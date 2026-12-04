'use strict';

if (prepararPagina('paciente')) {
  const selectMedicos = document.getElementById('medicos');
  const inputFecha = document.getElementById('fecha');
  const formCita = document.getElementById('form-cita');
  const msgCita = document.getElementById('msg-cita');
  const msgMis = document.getElementById('msg-mis');
  const lista = document.getElementById('lista-citas');

  inputFecha.min = hoyLocal();
  inputFecha.value = hoyLocal();

  async function cargarMedicos() {
    const r = await pedir('/api/pacientes/medicos');
    if (!r.ok) return mostrarRespuesta(msgCita, r);
    selectMedicos.replaceChildren(
      ...r.datos.map((m) => el('option', { value: m.id, texto: `${m.nombre} · ${m.especialidad}` }))
    );
  }

  async function cargarCitas() {
    const r = await pedir('/api/pacientes/citas');
    if (!r.ok) return mostrarRespuesta(msgMis, r);
    lista.replaceChildren(tabla([
      { titulo: 'Fecha', campo: 'fecha' },
      { titulo: 'Hora', campo: 'hora', sinCorte: true },
      { titulo: 'Médico', campo: 'medicoNombre' },
      { titulo: 'Síntomas', campo: 'sintomas' },
      { titulo: 'Estado', celda: estadoCelda },
      { titulo: '', sinCorte: true, celda: (c) => c.estado === 'pendiente'
          ? el('button', { clase: 'peligro', type: 'button', texto: 'Cancelar', alClick: () => cancelar(c.id) })
          : '' },
    ], r.datos, 'Todavía no tienes citas.'));
  }

  async function cancelar(id) {
    if (!confirm('¿Cancelar esta cita?')) return;
    const r = await pedir(`/api/pacientes/citas/${encodeURIComponent(id)}/cancelar`, { metodo: 'PUT', cuerpo: {} });
    mostrarRespuesta(msgMis, r, 'Cita cancelada.');
    if (r.ok) cargarCitas();
  }

  formCita.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const datos = datosDeFormulario(formCita);
    const errores = validarFront({ sintomas: datos.sintomas || '' });
    if (!datos.medicoId) errores.push('Elige un médico.');
    if (errores.length) return mostrarMensaje(msgCita, 'error', 'Revisa los datos:', errores);

    const r = await pedir('/api/pacientes/citas', { metodo: 'POST', cuerpo: datos });
    if (r.ok) {
      mostrarMensaje(msgCita, 'ok', `Cita agendada con ${r.datos.medico} el ${r.datos.fecha} a las ${r.datos.hora}.`);
      formCita.querySelector('textarea').value = '';
      cargarCitas();
    } else {
      mostrarRespuesta(msgCita, r);
    }
  });

  document.getElementById('recargar').addEventListener('click', cargarCitas);

  cargarMedicos();
  cargarCitas();
}
