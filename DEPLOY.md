# Desplegar Tripu

Repositorio: `sergio12mp/CartasViajes`. La publicación y el push los realiza el propietario. La aplicación está preparada para Vercel Hobby, sin cron.

## 1. Neon: base de datos

1. Crea un proyecto en [Neon](https://console.neon.tech/) para Tripu, preferiblemente en una región cercana a tus usuarios y a la función de Vercel.
2. Utiliza una rama/base de desarrollo para pruebas y otra para producción.
3. Copia las cadenas de conexión del panel a `.env`:
   - `DATABASE_URL`: conexión con pool, cuyo host incluye `-pooler`.
   - `DIRECT_URL`: conexión directa del mismo proyecto y base.
4. Conserva las opciones TLS de Neon, como `sslmode=require`.

El esquema usa `url` y `directUrl` según el patrón de [Prisma 6 con Neon](https://www.prisma.io/docs/orm/v6/overview/databases/neon). No copies credenciales del predictor a este proyecto.

## 2. Google OAuth

1. En [Google Cloud Console](https://console.cloud.google.com/), crea el proyecto **Tripu**.
2. En **Google Auth Platform → Información de marca**, rellena nombre de aplicación y correo de asistencia. Logo, dominios y enlaces son opcionales.
3. En **Google Auth Platform → Público**, elige **Externo** y, mientras esté en pruebas, añade tus correos y los de los amigos como **test users**. Para abrir el acceso, publica la aplicación OAuth y completa los requisitos que indique Google.
4. En **Google Auth Platform → Clientes**, crea un cliente OAuth de tipo **aplicación web**.
5. Añade los orígenes autorizados:
   - `http://localhost:3000`
   - `https://TU-APP.vercel.app`
6. Añade las URI de redirección autorizadas:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://TU-APP.vercel.app/api/auth/callback/google`
7. Guarda el ID como `AUTH_GOOGLE_ID` y el secreto como `AUTH_GOOGLE_SECRET`.

El sufijo de callback y las variables se corresponden con el [proveedor Google de Auth.js](https://authjs.dev/getting-started/providers/google). Una URI distinta, incluso por puerto o dominio, impide completar el flujo de [OAuth de Google](https://developers.google.com/identity/protocols/oauth2/web-server).

Genera un `AUTH_SECRET` local sin imprimirlo: puedes ejecutar este comando en la raíz **una vez**, con `.env` creado. Sustituye una línea vacía; no rota un secreto existente.

```powershell
@'
import fs from "node:fs";
import { randomBytes } from "node:crypto";
const path = ".env";
const text = fs.readFileSync(path, "utf8");
fs.writeFileSync(path, text.replace(/^AUTH_SECRET=""$/m,
  () => "AUTH_SECRET=" + randomBytes(32).toString("base64url")));
'@ | node --input-type=module -
```

Usa un secreto distinto en producción. `AUTH_URL` es opcional; si lo configuras, debe coincidir con el origen real.

## 3. Vercel

La actualización de sugerencias añade `CardSuggestion.rarity` como campo opcional para conservar las propuestas antiguas. Antes de publicar este código, ejecuta `npx prisma db push` contra la base correspondiente al despliegue. Las propuestas nuevas exigen rareza; las anteriores muestran «Sin rareza propuesta». No se necesita volver a ejecutar el seed.

Para unificar las categorías `reto` y `retos` en otra base, ejecuta `node --env-file-if-exists=.env --import tsx scripts/merge-challenge-category.ts` con las variables de esa base. Solo renombra la categoría a `reto` (visible como «Retos»), conservando cartas, sugerencias y cantidades de reparto. Si un viaje tiene reglas para ambas categorías, la operación se cancela sin cambios para revisar ese reparto. Puede repetirse y no requiere ejecutar el seed.

1. Publica los commits cuando estén revisados. Importa `sergio12mp/CartasViajes` en [Vercel](https://vercel.com/new).
2. Framework: **Next.js**. **Root Directory: raíz del repositorio (`./`)**. Node.js: **24.x**.
3. Build command: `npm run build`. Install command: `npm ci`.
4. Configura `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `ADMIN_EMAILS` (correos con acceso a `/admin`, separados por comas) y las claves de notificaciones `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (genera el par con `npx web-push generate-vapid-keys`; usa el mismo par en local y producción para no invalidar suscripciones) para el entorno correspondiente. Usa una base distinta en Preview si vas a probar cambios.
5. Si has añadido las variables en Vercel después del primer despliegue, crea un nuevo despliegue. El `.env` de tu PC no se copia a Vercel.
6. Despliega y sustituye `TU-APP.vercel.app` por el dominio real en Google OAuth. Para un dominio propio, registra también su origen y callback.
7. Si cambias variables, crea un nuevo despliegue para aplicarlas.

Si `/api/auth/providers` o `/api/auth/signin/google` devuelve **500 / Server error**, abre Vercel → proyecto → **Deployments** → despliegue → **Functions / Runtime Logs**. Las causas más habituales son `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` ausentes, `DATABASE_URL` incorrecta o que todavía no se ejecutó `npm run db:push` contra la base de producción. El navegador solo muestra el mensaje genérico de Auth.js; el log identifica la variable o tabla concreta.

Consulta los [ajustes de proyecto de Vercel](https://vercel.com/docs/project-configuration/general-settings) y su [documentación de variables](https://vercel.com/docs/environment-variables). No se necesitan claves de resultados deportivos ni configuración de cron.

## 4. Stripe (packs premium)

Por defecto los pagos están desactivados y todos los packs son gratuitos. Para cobrar, pon `PAYMENTS_ENABLED="true"` además de:

1. Crea una cuenta en [Stripe](https://dashboard.stripe.com/) y copia la **clave secreta** (`sk_test_…` en pruebas, `sk_live_…` en producción) en `STRIPE_SECRET_KEY`.
2. En **Developers → Webhooks**, añade un endpoint `https://TU-APP/api/stripe/webhook` con los eventos `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired` y `charge.refunded`. Copia su **signing secret** en `STRIPE_WEBHOOK_SECRET`.
3. Configura `NEXT_PUBLIC_APP_URL` con el dominio público (sin barra final) para que Stripe devuelva al usuario a la configuración del viaje.
4. En local, instala la CLI de Stripe y ejecuta `stripe listen --forward-to localhost:3000/api/stripe/webhook`; usa el secreto que imprime como `STRIPE_WEBHOOK_SECRET` y la tarjeta de pruebas `4242 4242 4242 4242`.

Los packs y sus precios se gestionan desde `/admin/packs`; las compras se listan en `/admin/purchases`. Si aún no hay Stripe, los packs premium aparecen bloqueados y puedes regalarlos por correo desde el panel.

## 5. Aplicar esquema y catálogo

Desde la raíz, con `.env` apuntando a la base elegida:

```bash
npm ci
npm run db:push
npm run db:seed
```

No uses `--accept-data-loss` para resolver avisos automáticamente. El catálogo se actualiza con upsert; retirar un tipo lo desactiva, conservando sus referencias.

Comprueba el checklist de [VERIFY.md](VERIFY.md), inicia sesión con dos cuentas y repite una jugada con reacción y otra con expiración. Las expiraciones se resuelven al cargar páginas o ejecutar acciones; no hay tareas programadas por minuto.

## Antes de publicar

Revisa los avisos de `npm audit` recogidos en `VERIFY.md` y actualiza las dependencias afectadas como un cambio separado del stack fijado en el plan. La compilación correcta no certifica el login con Google ni el despliegue de producción.
