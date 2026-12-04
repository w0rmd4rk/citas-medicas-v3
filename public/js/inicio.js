'use strict';

const PAGINA_POR_ROL = { paciente: '/paciente.html', medico: '/medico.html', administrador: '/admin.html' };

// Si ya hay sesion en esta pestana, directo a su pagina
if (Sesion.token() && PAGINA_POR_ROL[Sesion.rol()]) location.replace(PAGINA_POR_ROL[Sesion.rol()]);

const formLogin = document.getElementById('form-login');
const msgLogin = document.getElementById('msg-login');

formLogin.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const datos = datosDeFormulario(formLogin);
  if (!datos.username || !datos.password) {
    mostrarMensaje(msgLogin, 'error', 'Escribe usuario y contraseña.');
    return;
  }
  const boton = formLogin.querySelector('button');
  boton.disabled = true;
  const r = await pedir('/api/auth/login', { metodo: 'POST', cuerpo: datos });
  boton.disabled = false;
  if (!r.ok) {
    mostrarRespuesta(msgLogin, r);
    return;
  }
  Sesion.guardar(r.datos);
  location.replace(PAGINA_POR_ROL[r.datos.rol]);
});

const formRegistro = document.getElementById('form-registro');
const msgRegistro = document.getElementById('msg-registro');

formRegistro.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const datos = datosDeFormulario(formRegistro);
  const faltan = ['nombre', 'nss', 'curp', 'telefono', 'username', 'password'].filter((c) => !datos[c]);
  if (faltan.length) {
    mostrarMensaje(msgRegistro, 'error', `Faltan campos: ${faltan.join(', ')}`);
    return;
  }
  const errores = validarFront(datos);
  if (errores.length) {
    mostrarMensaje(msgRegistro, 'error', 'Revisa los datos:', errores);
    return;
  }
  const r = await pedir('/api/auth/registro', { metodo: 'POST', cuerpo: datos });
  mostrarRespuesta(msgRegistro, r, 'Cuenta creada. Ya puedes iniciar sesión con tu usuario.');
  if (r.ok) formRegistro.reset();
});
