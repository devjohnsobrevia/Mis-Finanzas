/**
 * AppGastos - Backend Serverless en Google Apps Script + Google Sheets
 *
 * Despliegue:
 * 1. Abre el Google Sheet -> Extensiones -> Apps Script (o script.google.com).
 * 2. Pega este archivo completo en Code.gs.
 * 3. Implementar -> Nueva implementacion -> Aplicacion web:
 *    - Ejecutar como: Yo (tu cuenta)
 *    - Quien tiene acceso: Cualquier persona
 * 4. Copia la URL /exec resultante y pegala en la app (Ajustes o Login).
 */

var SPREADSHEET_ID = '1mv_peA2u9DMhL-kOqpOcCMeuzNQbSS9lpz64HVLW6h0';
// Limite maximo de cuentas permitidas (0 = sin limite)
var MAX_USERS = 1;

var SHEETS_SCHEMA = {
  Usuarios: ['id', 'nombre', 'email', 'password_hash', 'salt', 'moneda', 'creado_en'],
  Movimientos: ['id', 'usuario_id', 'tipo', 'categoria', 'monto', 'descripcion', 'fecha', 'prestamo_id', 'creado_en'],
  Prestamos: [
    'id',
    'usuario_id',
    'nombre',
    'entidad',
    'saldo_pendiente',
    'monto_total',
    'cuota_mensual',
    'cuotas_totales',
    'cuotas_pagadas',
    'estado',
    'dia_pago',
    'creado_en',
  ],
  PagosPrestamos: ['id', 'usuario_id', 'prestamo_id', 'monto', 'fecha', 'nota', 'creado_en'],
};

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) || 'health';
    if (action === 'health') {
      return jsonResponse_(handleHealth_());
    }
    return jsonResponse_({ ok: false, error: 'Accion GET no soportada: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: formatError_(err) });
  }
}

function doPost(e) {
  try {
    var rawBody = (e && e.postData && e.postData.contents) || '{}';
    var request = JSON.parse(rawBody);
    var action = request.action;
    var token = request.token || '';
    var payload = request.payload || {};

    if (!action) {
      return jsonResponse_({ ok: false, error: 'Falta el campo action' });
    }

    if (action === 'health') {
      return jsonResponse_(handleHealth_());
    }

    if (action === 'register') {
      return withLock_(function () {
        return jsonResponse_(handleRegister_(payload));
      });
    }

    if (action === 'login') {
      return jsonResponse_(handleLogin_(payload));
    }

    var authUser = requireAuth_(token);

    switch (action) {
      case 'me':
        return jsonResponse_({ ok: true, user: sanitizeUser_(authUser) });
      case 'getDashboard':
        return jsonResponse_(handleGetDashboard_(authUser));
      case 'createMovement':
        return withLock_(function () {
          return jsonResponse_(handleCreateMovement_(authUser, payload));
        });
      case 'deleteMovement':
        return withLock_(function () {
          return jsonResponse_(handleDeleteMovement_(authUser, payload));
        });
      case 'createLoan':
        return withLock_(function () {
          return jsonResponse_(handleCreateLoan_(authUser, payload));
        });
      case 'payLoan':
        return withLock_(function () {
          return jsonResponse_(handlePayLoan_(authUser, payload));
        });
      case 'deleteLoan':
        return withLock_(function () {
          return jsonResponse_(handleDeleteLoan_(authUser, payload));
        });
      default:
        return jsonResponse_({ ok: false, error: 'Accion desconocida: ' + action });
    }
  } catch (err) {
    return jsonResponse_({ ok: false, error: formatError_(err) });
  }
}

function handleHealth_() {
  var ss = getSpreadsheet_();
  ensureSchema_(ss);
  var tabs = ss.getSheets().map(function (sheet) {
    return sheet.getName();
  });
  return {
    ok: true,
    spreadsheetName: ss.getName(),
    spreadsheetId: ss.getId(),
    tabs: tabs,
  };
}

function handleRegister_(payload) {
  var nombre = String(payload.nombre || '').trim();
  var email = normalizeEmail_(payload.email);
  var password = String(payload.password || '');
  var moneda = String(payload.moneda || 'CLP').trim().toUpperCase() || 'CLP';

  if (!nombre) {
    throw new Error('Ingresa tu nombre');
  }
  if (!email || email.indexOf('@') === -1) {
    throw new Error('Ingresa un correo valido');
  }
  if (password.length < 6) {
    throw new Error('La contrasena debe tener al menos 6 caracteres');
  }

  var ss = getSpreadsheet_();
  ensureSchema_(ss);
  var sheet = ss.getSheetByName('Usuarios');
  var rows = readObjects_(sheet);

  if (MAX_USERS > 0 && rows.length >= MAX_USERS) {
    throw new Error('Se alcanzo el limite maximo de usuarios permitidos.');
  }

  for (var i = 0; i < rows.length; i++) {
    if (normalizeEmail_(rows[i].email) === email) {
      throw new Error('Ya existe una cuenta registrada con ese correo');
    }
  }

  var id = generateId_('usr');
  var salt = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  var passwordHash = sha256Hex_(salt + ':' + password);
  var now = new Date().toISOString();

  sheet.appendRow([id, nombre, email, passwordHash, salt, moneda, now]);

  var user = {
    id: id,
    nombre: nombre,
    email: email,
    moneda: moneda,
    creado_en: now,
  };

  return {
    ok: true,
    token: createToken_(id, email),
    user: user,
  };
}

function handleLogin_(payload) {
  var email = normalizeEmail_(payload.email);
  var password = String(payload.password || '');

  if (!email || !password) {
    throw new Error('Ingresa correo y contrasena');
  }

  var ss = getSpreadsheet_();
  ensureSchema_(ss);
  var sheet = ss.getSheetByName('Usuarios');
  var rows = readObjects_(sheet);

  var found = null;
  for (var i = 0; i < rows.length; i++) {
    if (normalizeEmail_(rows[i].email) === email) {
      found = rows[i];
      break;
    }
  }

  if (!found) {
    throw new Error('Credenciales invalidas');
  }

  var expectedHash = sha256Hex_(String(found.salt) + ':' + password);
  if (expectedHash !== String(found.password_hash)) {
    throw new Error('Credenciales invalidas');
  }

  return {
    ok: true,
    token: createToken_(String(found.id), email),
    user: sanitizeUser_(found),
  };
}

function handleGetDashboard_(authUser) {
  var ss = getSpreadsheet_();
  ensureSchema_(ss);
  var userId = String(authUser.id);

  var movimientos = readObjects_(ss.getSheetByName('Movimientos'))
    .filter(function (row) {
      return String(row.usuario_id) === userId;
    })
    .map(normalizeMovement_)
    .sort(sortByDateDesc_);

  var prestamos = readObjects_(ss.getSheetByName('Prestamos'))
    .filter(function (row) {
      return String(row.usuario_id) === userId;
    })
    .map(normalizeLoan_)
    .sort(sortByCreatedDesc_);

  var pagosPrestamos = readObjects_(ss.getSheetByName('PagosPrestamos'))
    .filter(function (row) {
      return String(row.usuario_id) === userId;
    })
    .map(normalizeLoanPayment_)
    .sort(sortByDateDesc_);

  return {
    ok: true,
    user: sanitizeUser_(authUser),
    summary: computeSummary_(movimientos, prestamos, pagosPrestamos),
    movimientos: movimientos,
    prestamos: prestamos,
    pagosPrestamos: pagosPrestamos,
  };
}

function handleCreateMovement_(authUser, payload) {
  var tipo = String(payload.tipo || '').trim();
  var categoria = String(payload.categoria || '').trim() || 'Otros';
  var monto = round2_(Number(payload.monto));
  var descripcion = String(payload.descripcion || '').trim();
  var fecha = String(payload.fecha || todayISO_()).slice(0, 10);
  var prestamoId = String(payload.prestamo_id || '').trim();

  if (tipo !== 'ingreso' && tipo !== 'egreso') {
    throw new Error('Tipo de movimiento invalido');
  }
  if (!isFinite(monto) || monto <= 0) {
    throw new Error('El monto debe ser mayor a 0');
  }

  var ss = getSpreadsheet_();
  ensureSchema_(ss);
  var sheet = ss.getSheetByName('Movimientos');

  var id = generateId_('mov');
  var now = new Date().toISOString();

  sheet.appendRow([id, authUser.id, tipo, categoria, monto, descripcion, fecha, prestamoId, now]);

  return {
    ok: true,
    movimiento: {
      id: id,
      usuario_id: String(authUser.id),
      tipo: tipo,
      categoria: categoria,
      monto: monto,
      descripcion: descripcion,
      fecha: fecha,
      prestamo_id: prestamoId,
      creado_en: now,
    },
  };
}

function handleDeleteMovement_(authUser, payload) {
  var id = String(payload.id || '').trim();
  if (!id) {
    throw new Error('Falta el id del movimiento');
  }

  var ss = getSpreadsheet_();
  ensureSchema_(ss);
  var sheet = ss.getSheetByName('Movimientos');
  var deleted = deleteRowByIdAndUser_(sheet, id, String(authUser.id));

  if (!deleted) {
    throw new Error('Movimiento no encontrado');
  }

  return { ok: true, id: id };
}

function handleCreateLoan_(authUser, payload) {
  var nombre = String(payload.nombre || '').trim();
  var entidad = String(payload.entidad || '').trim();
  var montoTotal = round2_(Number(payload.monto_total));
  var saldoPendiente =
    payload.saldo_pendiente !== undefined && payload.saldo_pendiente !== ''
      ? round2_(Number(payload.saldo_pendiente))
      : montoTotal;
  var cuotaMensual = round2_(Number(payload.cuota_mensual || 0));
  var cuotasTotales = Math.max(1, Math.round(Number(payload.cuotas_totales || 1)));
  var cuotasPagadas = Math.max(0, Math.round(Number(payload.cuotas_pagadas || 0)));
  var diaPago = Math.min(31, Math.max(1, Math.round(Number(payload.dia_pago || 5))));

  if (!nombre) {
    throw new Error('Ingresa el nombre del prestamo');
  }
  if (!isFinite(montoTotal) || montoTotal <= 0) {
    throw new Error('El monto total debe ser mayor a 0');
  }
  if (!isFinite(saldoPendiente) || saldoPendiente < 0) {
    throw new Error('El saldo pendiente es invalido');
  }

  var estado = saldoPendiente <= 0 ? 'pagado' : 'activo';
  var id = generateId_('loan');
  var now = new Date().toISOString();

  var ss = getSpreadsheet_();
  ensureSchema_(ss);
  var sheet = ss.getSheetByName('Prestamos');

  sheet.appendRow([
    id,
    authUser.id,
    nombre,
    entidad,
    saldoPendiente,
    montoTotal,
    cuotaMensual,
    cuotasTotales,
    cuotasPagadas,
    estado,
    diaPago,
    now,
  ]);

  return {
    ok: true,
    prestamo: {
      id: id,
      usuario_id: String(authUser.id),
      nombre: nombre,
      entidad: entidad,
      saldo_pendiente: saldoPendiente,
      monto_total: montoTotal,
      cuota_mensual: cuotaMensual,
      cuotas_totales: cuotasTotales,
      cuotas_pagadas: cuotasPagadas,
      estado: estado,
      dia_pago: diaPago,
      creado_en: now,
    },
  };
}

function handlePayLoan_(authUser, payload) {
  var prestamoId = String(payload.prestamo_id || '').trim();
  var monto = round2_(Number(payload.monto));
  var fecha = String(payload.fecha || todayISO_()).slice(0, 10);
  var nota = String(payload.nota || '').trim();
  var registrarEgreso = payload.registrar_egreso !== false;

  if (!prestamoId) {
    throw new Error('Falta el id del prestamo');
  }
  if (!isFinite(monto) || monto <= 0) {
    throw new Error('El monto del pago debe ser mayor a 0');
  }

  var ss = getSpreadsheet_();
  ensureSchema_(ss);
  var loansSheet = ss.getSheetByName('Prestamos');
  var loansData = loansSheet.getDataRange().getValues();
  var headers = loansData[0];

  var idxId = headers.indexOf('id');
  var idxUser = headers.indexOf('usuario_id');
  var idxSaldo = headers.indexOf('saldo_pendiente');
  var idxCuotasPagadas = headers.indexOf('cuotas_pagadas');
  var idxEstado = headers.indexOf('estado');

  var targetRowIndex = -1;
  var loanObj = null;

  for (var r = 1; r < loansData.length; r++) {
    if (
      String(loansData[r][idxId]) === prestamoId &&
      String(loansData[r][idxUser]) === String(authUser.id)
    ) {
      targetRowIndex = r + 1;
      loanObj = rowToObject_(headers, loansData[r]);
      break;
    }
  }

  if (targetRowIndex === -1 || !loanObj) {
    throw new Error('Prestamo no encontrado');
  }

  var actualSaldo = Number(loanObj.saldo_pendiente || 0);
  var nuevoSaldo = Math.max(0, round2_(actualSaldo - monto));
  var nuevasCuotasPagadas = Number(loanObj.cuotas_pagadas || 0) + 1;
  var nuevoEstado = nuevoSaldo <= 0 ? 'pagado' : 'activo';

  loansSheet.getRange(targetRowIndex, idxSaldo + 1).setValue(nuevoSaldo);
  loansSheet.getRange(targetRowIndex, idxCuotasPagadas + 1).setValue(nuevasCuotasPagadas);
  loansSheet.getRange(targetRowIndex, idxEstado + 1).setValue(nuevoEstado);

  var paymentId = generateId_('pay');
  var now = new Date().toISOString();
  var paymentsSheet = ss.getSheetByName('PagosPrestamos');
  paymentsSheet.appendRow([paymentId, authUser.id, prestamoId, monto, fecha, nota, now]);

  var pago = {
    id: paymentId,
    usuario_id: String(authUser.id),
    prestamo_id: prestamoId,
    monto: monto,
    fecha: fecha,
    nota: nota,
    creado_en: now,
  };

  var movimiento = null;
  if (registrarEgreso) {
    var movId = generateId_('mov');
    var desc = nota ? 'Pago: ' + loanObj.nombre + ' (' + nota + ')' : 'Pago de prestamo: ' + loanObj.nombre;
    var movSheet = ss.getSheetByName('Movimientos');
    movSheet.appendRow([movId, authUser.id, 'egreso', 'Pago de préstamo', monto, desc, fecha, prestamoId, now]);
    movimiento = {
      id: movId,
      usuario_id: String(authUser.id),
      tipo: 'egreso',
      categoria: 'Pago de préstamo',
      monto: monto,
      descripcion: desc,
      fecha: fecha,
      prestamo_id: prestamoId,
      creado_en: now,
    };
  }

  loanObj.saldo_pendiente = nuevoSaldo;
  loanObj.cuotas_pagadas = nuevasCuotasPagadas;
  loanObj.estado = nuevoEstado;

  return {
    ok: true,
    pago: pago,
    prestamo: normalizeLoan_(loanObj),
    movimiento: movimiento,
  };
}

function handleDeleteLoan_(authUser, payload) {
  var id = String(payload.id || '').trim();
  if (!id) {
    throw new Error('Falta el id del prestamo');
  }

  var ss = getSpreadsheet_();
  ensureSchema_(ss);
  var loansSheet = ss.getSheetByName('Prestamos');
  var deleted = deleteRowByIdAndUser_(loansSheet, id, String(authUser.id));

  if (!deleted) {
    throw new Error('Prestamo no encontrado');
  }

  var paymentsSheet = ss.getSheetByName('PagosPrestamos');
  deleteRowsByPredicate_(paymentsSheet, function (obj) {
    return String(obj.prestamo_id) === id && String(obj.usuario_id) === String(authUser.id);
  });

  return { ok: true, id: id };
}

function getSpreadsheet_() {
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    return active;
  }
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function ensureSchema_(ss) {
  var names = Object.keys(SHEETS_SCHEMA);
  for (var i = 0; i < names.length; i++) {
    var name = names[i];
    var headers = SHEETS_SCHEMA[name];
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.setFrozenRows(1);
    } else if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.setFrozenRows(1);
    }
  }
}

function requireAuth_(token) {
  if (!token) {
    throw new Error('Sesion requerida. Inicia sesion nuevamente.');
  }
  var claims = verifyToken_(token);
  var ss = getSpreadsheet_();
  ensureSchema_(ss);
  var users = readObjects_(ss.getSheetByName('Usuarios'));
  for (var i = 0; i < users.length; i++) {
    if (String(users[i].id) === String(claims.sub)) {
      return users[i];
    }
  }
  throw new Error('Usuario no encontrado. Inicia sesion nuevamente.');
}

function sanitizeUser_(row) {
  return {
    id: String(row.id),
    nombre: String(row.nombre),
    email: String(row.email),
    moneda: String(row.moneda || 'CLP'),
    creado_en: String(row.creado_en || ''),
  };
}

function getTokenSecret_() {
  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('APPGASTOS_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('APPGASTOS_SECRET', secret);
  }
  return secret;
}

function createToken_(userId, email) {
  var payload = {
    sub: userId,
    email: email,
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
  };
  var encodedPayload = base64UrlEncode_(JSON.stringify(payload));
  var signatureBytes = Utilities.computeHmacSha256Signature(encodedPayload, getTokenSecret_());
  var signature = base64UrlEncodeBytes_(signatureBytes);
  return encodedPayload + '.' + signature;
}

function verifyToken_(token) {
  var parts = String(token).split('.');
  if (parts.length !== 2) {
    throw new Error('Token de sesion invalido');
  }
  var encodedPayload = parts[0];
  var providedSig = parts[1];
  var expectedBytes = Utilities.computeHmacSha256Signature(encodedPayload, getTokenSecret_());
  var expectedSig = base64UrlEncodeBytes_(expectedBytes);
  if (providedSig !== expectedSig) {
    throw new Error('Token de sesion invalido');
  }
  var decoded = Utilities.newBlob(Utilities.base64DecodeWebSafe(encodedPayload)).getDataAsString('UTF-8');
  var claims = JSON.parse(decoded);
  if (!claims.exp || Date.now() > Number(claims.exp)) {
    throw new Error('Tu sesion expiro. Inicia sesion nuevamente.');
  }
  return claims;
}

function sha256Hex_(input) {
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, input, Utilities.Charset.UTF_8);
  var hex = '';
  for (var i = 0; i < digest.length; i++) {
    var byteVal = digest[i] < 0 ? digest[i] + 256 : digest[i];
    var part = byteVal.toString(16);
    if (part.length === 1) {
      part = '0' + part;
    }
    hex += part;
  }
  return hex;
}

function base64UrlEncode_(str) {
  return Utilities.base64EncodeWebSafe(str, Utilities.Charset.UTF_8).replace(/=+$/, '');
}

function base64UrlEncodeBytes_(bytes) {
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '');
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function readObjects_(sheet) {
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) {
    return [];
  }
  var headers = values[0];
  var out = [];
  for (var r = 1; r < values.length; r++) {
    if (!values[r][0]) {
      continue;
    }
    out.push(rowToObject_(headers, values[r]));
  }
  return out;
}

function rowToObject_(headers, row) {
  var obj = {};
  for (var c = 0; c < headers.length; c++) {
    obj[String(headers[c])] = row[c];
  }
  return obj;
}

function deleteRowByIdAndUser_(sheet, id, userId) {
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) {
    return false;
  }
  var headers = values[0];
  var idxId = headers.indexOf('id');
  var idxUser = headers.indexOf('usuario_id');
  for (var r = values.length - 1; r >= 1; r--) {
    if (String(values[r][idxId]) === id && String(values[r][idxUser]) === userId) {
      sheet.deleteRow(r + 1);
      return true;
    }
  }
  return false;
}

function deleteRowsByPredicate_(sheet, predicate) {
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) {
    return;
  }
  var headers = values[0];
  for (var r = values.length - 1; r >= 1; r--) {
    var obj = rowToObject_(headers, values[r]);
    if (predicate(obj)) {
      sheet.deleteRow(r + 1);
    }
  }
}

function normalizeMovement_(row) {
  return {
    id: String(row.id),
    usuario_id: String(row.usuario_id),
    tipo: String(row.tipo),
    categoria: String(row.categoria || 'Otros'),
    monto: round2_(Number(row.monto || 0)),
    descripcion: String(row.descripcion || ''),
    fecha: normalizeDateString_(row.fecha),
    prestamo_id: String(row.prestamo_id || ''),
    creado_en: String(row.creado_en || ''),
  };
}

function normalizeLoan_(row) {
  var saldo = round2_(Number(row.saldo_pendiente || 0));
  return {
    id: String(row.id),
    usuario_id: String(row.usuario_id),
    nombre: String(row.nombre || ''),
    entidad: String(row.entidad || ''),
    saldo_pendiente: saldo,
    monto_total: round2_(Number(row.monto_total || 0)),
    cuota_mensual: round2_(Number(row.cuota_mensual || 0)),
    cuotas_totales: Math.max(1, Math.round(Number(row.cuotas_totales || 1))),
    cuotas_pagadas: Math.max(0, Math.round(Number(row.cuotas_pagadas || 0))),
    estado: saldo <= 0 ? 'pagado' : String(row.estado || 'activo'),
    dia_pago: Math.round(Number(row.dia_pago || 5)),
    creado_en: String(row.creado_en || ''),
  };
}

function normalizeLoanPayment_(row) {
  return {
    id: String(row.id),
    usuario_id: String(row.usuario_id),
    prestamo_id: String(row.prestamo_id),
    monto: round2_(Number(row.monto || 0)),
    fecha: normalizeDateString_(row.fecha),
    nota: String(row.nota || ''),
    creado_en: String(row.creado_en || ''),
  };
}

function computeSummary_(movimientos, prestamos, pagosPrestamos) {
  var totalIngresos = 0;
  var totalEgresos = 0;
  for (var i = 0; i < movimientos.length; i++) {
    if (movimientos[i].tipo === 'ingreso') {
      totalIngresos += Number(movimientos[i].monto || 0);
    } else if (movimientos[i].tipo === 'egreso') {
      totalEgresos += Number(movimientos[i].monto || 0);
    }
  }

  var deudaTotalPrestamos = 0;
  var prestamosActivos = 0;
  for (var j = 0; j < prestamos.length; j++) {
    if (prestamos[j].estado === 'activo') {
      prestamosActivos += 1;
      deudaTotalPrestamos += Number(prestamos[j].saldo_pendiente || 0);
    }
  }

  var totalPagadoPrestamos = 0;
  for (var k = 0; k < pagosPrestamos.length; k++) {
    totalPagadoPrestamos += Number(pagosPrestamos[k].monto || 0);
  }

  return {
    totalIngresos: round2_(totalIngresos),
    totalEgresos: round2_(totalEgresos),
    saldoActual: round2_(totalIngresos - totalEgresos),
    deudaTotalPrestamos: round2_(deudaTotalPrestamos),
    totalPagadoPrestamos: round2_(totalPagadoPrestamos),
    prestamosActivos: prestamosActivos,
  };
}

function normalizeDateString_(value) {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value || todayISO_()).slice(0, 10);
}

function todayISO_() {
  return new Date().toISOString().slice(0, 10);
}

function normalizeEmail_(email) {
  return String(email || '').trim().toLowerCase();
}

function generateId_(prefix) {
  return prefix + '_' + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
}

function round2_(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function sortByDateDesc_(a, b) {
  if (a.fecha !== b.fecha) {
    return a.fecha < b.fecha ? 1 : -1;
  }
  return a.creado_en < b.creado_en ? 1 : -1;
}

function sortByCreatedDesc_(a, b) {
  return a.creado_en < b.creado_en ? 1 : -1;
}

function formatError_(err) {
  return err && err.message ? err.message : String(err);
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
