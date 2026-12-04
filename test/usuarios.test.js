const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { crearTokenAcceso } = require('../middleware/auth');
const { esCuentaProtegida } = require('../lib/usuarios');
const { crearRouterEliminacionUsuarios } = require('../routes/usuarios');

async function iniciarApi(t, usuariosIniciales) {
  let usuarios = usuariosIniciales;
  let guardados = 0;
  const app = express();
  app.use('/api/usuarios', crearRouterEliminacionUsuarios({
    leerUsuarios: () => usuarios,
    guardarUsuarios: (actualizados) => {
      usuarios = actualizados;
      guardados += 1;
    }
  }));

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  return {
    url: `http://127.0.0.1:${server.address().port}/api/usuarios`,
    usuarios: () => usuarios,
    guardados: () => guardados
  };
}

async function eliminar(url, id, identidad) {
  const token = crearTokenAcceso(identidad);
  return fetch(`${url}/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
  });
}

test('identifica la cuenta protegida por ID estable o por el usuario melani', () => {
  assert.equal(esCuentaProtegida({ id: 1, usuario: 'cuenta-renombrada' }), true);
  assert.equal(esCuentaProtegida({ id: 9, usuario: 'melani' }), true);
  assert.equal(esCuentaProtegida({ id: 9, usuario: 'otra-cuenta' }), false);
});

test('la API rechaza que otro administrador elimine a melani', async (t) => {
  const api = await iniciarApi(t, [
    { id: 1, usuario: 'melani', rol: 'Administrador', cuentaProtegida: true },
    { id: 2, usuario: 'otro-admin', rol: 'Administrador' },
    { id: 3, usuario: 'usuario', rol: 'Usuario' }
  ]);

  const response = await eliminar(api.url, 1, { id: 2, rol: 'Administrador' });

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    mensaje: 'No se puede eliminar la cuenta principal del sistema'
  });
  assert.equal(api.usuarios().some((usuario) => usuario.usuario === 'melani'), true);
  assert.equal(api.guardados(), 0);
});

test('un administrador puede eliminar otros usuarios', async (t) => {
  const api = await iniciarApi(t, [
    { id: 1, usuario: 'melani', rol: 'Administrador', cuentaProtegida: true },
    { id: 2, usuario: 'otro-admin', rol: 'Administrador' },
    { id: 3, usuario: 'usuario-normal', rol: 'Usuario' }
  ]);

  const response = await eliminar(api.url, 3, { id: 2, rol: 'Administrador' });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { mensaje: 'Usuario eliminado exitosamente' });
  assert.equal(api.usuarios().some((usuario) => usuario.id === 3), false);
  assert.equal(api.guardados(), 1);
});

test('la API conserva el permiso de administrador y rechaza a usuarios normales', async (t) => {
  const api = await iniciarApi(t, [
    { id: 1, usuario: 'melani', rol: 'Administrador', cuentaProtegida: true },
    { id: 2, usuario: 'otro-admin', rol: 'Administrador' },
    { id: 3, usuario: 'usuario-normal', rol: 'Usuario' }
  ]);

  const response = await eliminar(api.url, 2, { id: 3, rol: 'Usuario' });

  assert.equal(response.status, 403);
  assert.equal(api.usuarios().some((usuario) => usuario.id === 2), true);
  assert.equal(api.guardados(), 0);
});
