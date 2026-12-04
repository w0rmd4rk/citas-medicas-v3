'use strict';

if (prepararPagina('medico')) {
  const inputFecha = document.getElementById('fecha');
  const msg = document.getElementById('msg');
  const agenda = document.getElementById('agenda');
  inputFecha.value = hoyLocal();

  async function cargar() {
    const fecha = inputFecha.value || hoyLocal();
    const r = await pedir(`/api/medico/citas?fecha=${encodeURIComponent(fecha)}`);
    if (!r.ok) return mostrarRespuesta(msg, r);
    agenda.replaceChildren(tabla([
      { titulo: 'Hora', campo: 'hora', sinCorte: true },
      { titulo: 'Paciente', campo: 'pacienteNombre' },
      { titulo: 'NSS', campo: 'nss' },
      { titulo: 'Teléfono', campo: 'telefono' },
      { titulo: 'Síntomas', campo: 'sintomas' },
      { titulo: 'Estado', celda: estadoCelda },
      { titulo: '', sinCorte: true, celda: (c) => c.estado === 'pendiente'
          ? el('button', { type: 'button', texto: 'Marcar atendida', alClick: () => atender(c.id) })
          : '' },
    ], r.datos, 'Sin citas para esta fecha.'));
  }

  async function atender(id) {
    const r = await pedir(`/api/medico/citas/${encodeURIComponent(id)}/atender`, { metodo: 'PUT', cuerpo: {} });
    mostrarRespuesta(msg, r, 'Cita marcada como atendida.');
    if (r.ok) cargar();
  }

  document.getElementById('form-fecha').addEventListener('submit', (evento) => {
    evento.preventDefault();
    cargar();
  });

  cargar();
}
