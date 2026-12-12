# Saldo (AppGastos) — Finanzas Personales + Google Sheets

Aplicación multiplataforma (**Expo / React Native + TypeScript**) para controlar **ingresos, egresos, saldo mensual, presupuesto y pagos de préstamos**, con interfaz oscura basada en el diseño de `stitch_design` y backend en tu propio **Google Sheets**. Funciona tanto en **Android/iOS (Expo Go / nativo)** como en **Web (GitHub Pages)**.

---

## 1. Google Sheet creado

- **Nombre:** `AppGastos - Finanzas Personales`
- **ID:** `1mv_peA2u9DMhL-kOqpOcCMeuzNQbSS9lpz64HVLW6h0`
- **Enlace:** https://docs.google.com/spreadsheets/d/1mv_peA2u9DMhL-kOqpOcCMeuzNQbSS9lpz64HVLW6h0/edit

Pestañas configuradas:
- `Resumen`: métricas globales automáticas (`SUMIF`, `COUNTIF`, `COUNTA`).
- `Usuarios`: cuentas registradas con hash SHA-256 + salt por usuario.
- `Movimientos`: historial de ingresos y egresos por usuario.
- `Prestamos`: préstamos activos y saldados.
- `PagosPrestamos`: registro histórico de abonos y cuotas pagadas.

---

## 2. Desplegar el Backend en Google Apps Script (`backend/Code.gs`)

1. Abre tu hoja de Google Sheets y entra a **Extensiones → Apps Script**.
2. Borra el contenido por defecto de `Code.gs` y pega el código completo de [`backend/Code.gs`](backend/Code.gs).
3. Haz clic en **Implementar → Nueva implementación**:
   - **Tipo:** Aplicación web
   - **Ejecutar como:** Yo (`devjohnsobrevia@gmail.com`)
   - **Quién tiene acceso:** Cualquier persona
4. Copia la **URL de la aplicación web** (`/exec`) y pégala en la pantalla de Login (**Google Sheets**) o en **Ajustes** dentro de la app (o defínela como `EXPO_PUBLIC_SHEETS_API_URL` en `.env` / GitHub Actions Variables).

> **Nota:** Mientras no configures la URL de Apps Script, la app funciona automáticamente en **Modo Local (Offline)** usando `AsyncStorage` / `localStorage`.

---

## 3. Publicar el Frontend en GitHub Pages

El proyecto ya incluye `app.config.js` (soporte dinámico para `EXPO_BASE_URL`), `scripts/prepare-pages.mjs` (genera `.nojekyll` y `404.html`), `gh-pages` y el workflow automático [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml).

### Opción A — Automática con GitHub Actions (recomendada)

1. Conecta este repositorio local con tu repositorio en GitHub y sube tu código:
   ```bash
   git remote add origin https://github.com/TU_USUARIO/TU_REPO.git
   git add .
   git commit -m "feat: Saldo app con diseño Stitch y deploy en GitHub Pages"
   git push -u origin master
   ```
2. En GitHub, ve a **Settings → Pages → Build and deployment → Source** y selecciona **GitHub Actions**.
3. Opcionalmente, en **Settings → Secrets and variables → Actions → Variables**, agrega `EXPO_PUBLIC_SHEETS_API_URL` con tu URL `/exec` de Apps Script para que todos los usuarios que abran tu página ya queden conectados a tu hoja sin configurarla manualmente.
4. En cada `push` a `main` o `master`, GitHub Actions compila y publica automáticamente en `https://TU_USUARIO.github.io/TU_REPO/`.

### Opción B — Manual desde tu computadora (`gh-pages`)

```powershell
$env:EXPO_BASE_URL = "/TU_REPO"   # déjalo vacío si tu repo es TU_USUARIO.github.io
npm run build:pages
npm run deploy:pages
```

---

## 4. Ejecutar en tu teléfono (Android / iOS)

```bash
npm install
npx expo start
```

Escanea el código QR con **Expo Go** (Android o iOS).
