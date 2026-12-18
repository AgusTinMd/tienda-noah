# Guía de operación

Configuración de los servicios externos y tareas de mantenimiento. Los valores secretos van solo
en el `.env` local (fuera de git) y en las variables de entorno de Vercel; nunca en el repositorio.

## Variables de entorno

| Variable                                | Dónde                         | Para qué                                                                                                                                         |
| --------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`                          | `.env` y Vercel (obligatoria) | Conexión de la app: pooler de Supabase en **modo transacción** (puerto 6543, `?pgbouncer=true`)                                                  |
| `DIRECT_URL`                            | Solo `.env` local             | Migraciones, seed y scripts: pooler en modo sesión (puerto 5432)                                                                                 |
| `SUPABASE_URL`                          | `.env` y Vercel (obligatoria) | URLs públicas de las imágenes. No es secreta                                                                                                     |
| `SUPABASE_SERVICE_ROLE_KEY`             | `.env` y Vercel (obligatoria) | Clave secreta de Supabase (`sb_secret_...`, en Project Settings → API Keys → Secret keys): subidas a Storage y links firmados. **Solo servidor** |
| `AUTH_SECRET`                           | `.env` y Vercel (obligatoria) | Firma y cifra la cookie de sesión. Distinta en cada entorno                                                                                      |
| `NEXTAUTH_URL`                          | Solo `.env` local             | `http://localhost:3000`. En Vercel no se carga: Auth.js usa el dominio con el que se entra                                                       |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | `.env` y Vercel               | Cliente OAuth de Google. Sin ellas no aparece el ingreso con Google                                                                              |
| `ADMIN_EMAILS`                          | Solo `.env` local             | Emails a los que `npm run admin:asignar` les asigna el rol de administración                                                                     |
| `RESEND_API_KEY`                        | `.env` y Vercel               | Envío de emails. Sin ella los emails solo van al log                                                                                             |
| `EMAIL_REMITENTE`                       | `.env` y Vercel               | Remitente. Sin dominio propio, `Nombre <onboarding@resend.dev>`, que solo entrega al dueño de la cuenta de Resend                                |
| `EMAIL_RESPONDER_A`                     | `.env` y Vercel (opcional)    | Dirección que recibe las respuestas de los clientes                                                                                              |
| `CRON_SECRET`                           | `.env` y Vercel (obligatoria) | Protege `/api/cron/*`. **El mismo valor** en los dos lados (Supabase Cron lo lee de Vault)                                                       |
| `DB_POOL_MAX`                           | Opcional                      | Conexiones por instancia hacia el pooler. Por defecto 3                                                                                          |
| `URL_PUBLICA`                           | Solo `.env` local             | URL del sitio para los links de los emails y las URLs de retorno de Mercado Pago. En Vercel se deduce sola (ver Despliegue)                      |
| `MP_ACCESS_TOKEN`                       | `.env` y Vercel (obligatoria) | Access token de Mercado Pago. Solo servidor                                                                                                      |
| `MP_WEBHOOK_SECRET`                     | `.env` y Vercel (obligatoria) | Clave secreta de webhooks de Mercado Pago: verifica la firma de los avisos                                                                       |

## Mercado Pago

La API de Orders no acepta una URL de notificación por order: vale la que se configura en la
aplicación (una por aplicación y modo). Por eso cada entorno (producción y `DEV`) usa una
aplicación distinta, con su URL, su access token y su clave secreta.

1. En [Mercado Pago Developers](https://www.mercadopago.com.ar/developers/panel/app), crear una
   aplicación de Checkout Pro con tipo de API **API de Orders**.
2. Para pruebas, en la aplicación → **Cuentas de prueba**, crear un usuario **vendedor** y uno
   **comprador** (Argentina). Sus datos no se guardan en el repositorio.
3. Entrar al panel con el usuario vendedor de prueba, crear ahí una aplicación igual y copiar su
   **Access Token** a `MP_ACCESS_TOKEN` (con un usuario de prueba, las credenciales de
   "producción" son de prueba).
4. En esa aplicación → **Webhooks → Configurar notificaciones**, modo **Producción**:
   - URL: `https://<dominio de producción>/api/webhooks/mercadopago`;
   - evento: **Order (Mercado Pago)**;
   - guardar y copiar la **Clave secreta** a `MP_WEBHOOK_SECRET`.
5. Cargar las dos variables en el `.env` y en Vercel (**Production**) y volver a desplegar `main`.
6. Para `DEV`, crear otra aplicación igual. URL del webhook:
   `https://<URL de la rama DEV>/api/webhooks/mercadopago?x-vercel-protection-bypass=<secreto de Protection Bypass for Automation>`.
   El parámetro deja pasar el aviso por la protección de las previsualizaciones y no cambia la
   firma. Su access token y su clave secreta van a Vercel, entorno **Preview**, limitadas a `DEV`.
7. Para pagar en las pruebas, entrar a Checkout Pro con el usuario comprador de prueba y usar las
   [tarjetas de prueba](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/integration-test-introduction)
   (titular `APRO` para aprobado, `OTHE` para rechazado).

En local Mercado Pago no puede llamar a `localhost`: el webhook se prueba contra un despliegue.

## Google OAuth

1. En [Google Cloud Console](https://console.cloud.google.com/), crear un proyecto.
2. **Google Auth Platform → Branding** (pantalla de consentimiento): tipo **Externo**, nombre de la
   tienda y email de soporte. Alcances básicos (`openid`, `email`, `profile`), que no necesitan
   verificación de Google.
3. En **Audience**, pasar la app a **En producción** para que entre cualquier cuenta de Google (en
   modo prueba solo entran los usuarios de prueba agregados).
4. **Clients → Crear cliente → Aplicación web**:
   - **Orígenes de JavaScript autorizados:** `http://localhost:3000`, el dominio de producción y la
     URL de la rama `DEV`.
   - **URIs de redireccionamiento autorizados:** `<origen>/api/auth/callback/google` para cada uno
     de esos orígenes.
5. Copiar el ID de cliente a `AUTH_GOOGLE_ID` y el secreto a `AUTH_GOOGLE_SECRET`, en el `.env` y
   en Vercel (Production y Preview).
6. Generar `AUTH_SECRET` (el comando está en `.env.example`): uno para el `.env` y otro para Vercel.

En los despliegues de previsualización sueltos (que no son la rama `DEV`) el ingreso con Google no
funciona porque su URL no está registrada; email y contraseña sí.

## Rol de administración

El rol de administración nunca se obtiene desde la web.

1. La persona entra una vez a la tienda con Google (así la cuenta existe y el email está
   verificado).
2. Con su email en `ADMIN_EMAILS` del `.env`, correr `npm run admin:asignar` (o
   `npm run admin:asignar -- email@ejemplo.com`).

## Vercel

1. **Settings → Environments → Production → Branch Tracking**: rama `main`.
2. **Settings → Environment Variables**, entorno **Production**: `DATABASE_URL`, `SUPABASE_URL`,
   `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`,
   `RESEND_API_KEY`, `EMAIL_REMITENTE`, `EMAIL_RESPONDER_A`, `CRON_SECRET`, `MP_ACCESS_TOKEN` y
   `MP_WEBHOOK_SECRET`. `DIRECT_URL` no hace falta.
3. Entorno **Preview**, limitadas a la rama `DEV` (**Preview → Select Custom Branch → DEV**): las
   mismas, con las credenciales de la aplicación de Mercado Pago de `DEV`. No cargar `URL_PUBLICA`
   ni `NEXTAUTH_URL`.
4. **Settings → Deployment Protection → Protection Bypass for Automation:** generar el secreto
   (va en la URL del webhook de Mercado Pago de `DEV`).
5. Dejar activado **Automatically expose System Environment Variables**: `urlPublica()` usa
   `VERCEL_BRANCH_URL` en Preview y `VERCEL_PROJECT_PRODUCTION_URL` en Production.
6. Volver a desplegar `main` y `DEV` para que tomen las variables.

Notas:

- El build no necesita la base ni secretos (el cliente de Prisma se crea en el primer uso) y no
  aplica migraciones.
- La app se conecta por el pooler en modo transacción (6543), el que corresponde para funciones
  serverless. Cada instancia usa como mucho `DB_POOL_MAX` conexiones.
- En `DEV` no corren los crons: Vercel Cron es solo de producción y Supabase Cron llama a
  producción. Las reservas vencen solas al leer el catálogo o crear un pedido; el resto se prueba
  llamando a `/api/cron/<tarea>` a mano.

## Migraciones

Antes de mergear a `DEV` un PR con migraciones, aplicarlas desde una máquina con el `.env`:

```bash
npm run db:deploy
```

## Supabase Cron

```bash
npm run cron:programar -- https://<dominio de producción>
```

Activa pg_cron y pg_net, guarda `CRON_SECRET` en Vault y programa `/api/cron/todas` cada 15
minutos. Se puede volver a correr, por ejemplo si cambia la URL o el secreto;
`npm run cron:programar -- --quitar` lo saca. Las respuestas quedan unas horas en
`net._http_response` para revisar errores. Si cambia el dominio de producción, hay que volver a
programarlo.

Para correr una tarea a mano:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/todas
```

## Base diaria: base despierta y backup

El workflow `.github/workflows/base-diaria.yml` corre todos los días (y a mano desde la pestaña
Actions). Hace una consulta mínima a la base para que el plan gratis de Supabase no la pause por
inactividad, y guarda un backup lógico del esquema `public`, cifrado, en la carpeta
`tienda-backups` de Google Drive.

La subida a Drive la hace una app web de Google Apps Script (`scripts/backup-drive.gs`) que corre
en la cuenta de Google donde van las copias: el workflow le manda el archivo cifrado con un POST.
Así no hace falta un cliente OAuth publicado (Google pide un dominio propio para publicarlo, y en
modo de prueba el acceso vence a los 7 días).

- Las copias de más de 90 días (por la fecha del nombre) van a la papelera de Drive, que las
  borra del todo a los 30 días. Solo se tocan los `base-AAAA-MM-DD.dump.gpg` de esa carpeta.
- Una corrida repetida el mismo día reemplaza la copia de ese día: primero se guarda la nueva y
  recién después la anterior va a la papelera.
- Solo se acepta el backup de hoy, ayer o mañana (UTC, por la fecha del nombre): aunque el token se
  filtrara, no se podrían subir copias con fechas que nunca vencen.
- Drive es el único destino: si la subida falla, o faltan sus secrets, el job falla y ese día no
  queda backup. El ping a la base corre igual, antes del backup.
- Al terminar, haya fallado o no, todo lo del backup se borra del runner.

### Secrets

Van en Settings → Secrets and variables → Actions del repositorio:

| Secret               | Qué es                                                                                                                                              |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SUPABASE_DB_URL`    | Cadena de conexión del Session pooler (puerto 5432), con la misma forma que `DIRECT_URL`. Los runners de GitHub no tienen IPv6, por eso el pooler. |
| `BACKUP_PASSPHRASE`  | Clave para cifrar el backup. El backup nunca sale del runner sin cifrar.                                                                            |
| `DRIVE_SCRIPT_URL`   | URL de la app web de Apps Script, la que termina en `/exec`.                                                                                        |
| `DRIVE_SCRIPT_TOKEN` | Token que autoriza la subida: el mismo valor que `BACKUP_TOKEN` en las propiedades del script.                                                     |

**`BACKUP_PASSPHRASE`** tiene que ser aleatoria, de al menos 32 caracteres, por ejemplo la salida
de `openssl rand -base64 32`. Se guarda también fuera de GitHub, en un gestor de contraseñas: un
secret de GitHub no se puede volver a leer, y sin la clave ningún backup se puede abrir.

**`DRIVE_SCRIPT_TOKEN`** también tiene que ser aleatorio y largo (el script rechaza uno de menos
de 32 caracteres), por ejemplo `openssl rand -hex 32`. Es lo único que impide que otro suba
archivos a la carpeta: la URL de la app web no es secreta.

### Google Drive (Apps Script)

Conviene usar una cuenta de Google dedicada a los backups, y no una personal o de trabajo: el
script corre con los permisos de Drive de la cuenta que lo implementa, y así un problema con la
app web no alcanza al resto de los archivos.

Con la cuenta de Google donde se quieren guardar las copias:

1. En [script.google.com](https://script.google.com), **Nuevo proyecto**. Reemplazar el contenido
   de `Código.gs` por el de `scripts/backup-drive.gs` y guardar.
2. En **Configuración del proyecto** (el engranaje) → **Propiedades del script**, agregar
   `BACKUP_TOKEN` con el token generado. No hay que crear la carpeta: el script crea
   `tienda-backups` en la raíz del Drive la primera vez y guarda su id en la propiedad
   `CARPETA_ID`.
3. **Implementar** → **Nueva implementación** → tipo **App web**: ejecutar como **Yo**, quién
   tiene acceso **Cualquier usuario**. La primera vez Google pide autorizar el acceso a Drive con
   esa cuenta (puede mostrar "Google no verificó esta app": es el propio script; se sigue con
   "Configuración avanzada" → "Ir a ...").
4. Copiar la **URL de la app web** (la que termina en `/exec`, no la de `/dev`): es
   `DRIVE_SCRIPT_URL`. El mismo token de `BACKUP_TOKEN` va en `DRIVE_SCRIPT_TOKEN`.

"Cualquier usuario" deja llamar a la URL sin iniciar sesión, que es lo que necesita el workflow.
La seguridad está en el token, y el archivo llega cifrado con gpg.

**Al cambiar el código del script** hay que publicarlo de nuevo: **Implementar** → **Gestionar
implementaciones** → editar la existente (el lápiz) → **Versión: nueva versión** → Implementar.
Así se conserva la URL. Una **Nueva implementación** da otra URL, y habría que actualizar
`DRIVE_SCRIPT_URL`.

### Primera corrida

Los workflows programados corren solo desde la rama por defecto (`main`), y GitHub los pausa en un
repositorio público después de 60 días sin actividad. Apenas el workflow llegue a `main`, conviene
correrlo a mano (Actions → Base diaria → Run workflow) y confirmar que la corrida termina en verde
y que el archivo `base-AAAA-MM-DD.dump.gpg` llega a `tienda-backups` en Drive. Si falla, el error
del paso "Guardar en Google Drive" dice si faltan secrets o qué respondió el script
(`no_autorizado`: el token no coincide; `datos_invalidos`; `error_interno`: falló Drive).

### Restaurar

Bajar el `.dump.gpg` de la carpeta `tienda-backups` de Drive y, con Postgres 17 instalado:

```bash
gpg --decrypt base-AAAA-MM-DD.dump.gpg > base.dump
pg_restore --no-owner --no-privileges --dbname "<cadena de conexión>" base.dump
```

gpg pide la clave del backup (`BACKUP_PASSPHRASE`).

## Emails con dominio propio

Con `onboarding@resend.dev`, Resend solo entrega al email del dueño de la cuenta. Para mandarles a
los clientes hay que verificar un dominio en resend.com/domains y cambiar `EMAIL_REMITENTE`.

## Archivos digitales por consola

Además del panel, los archivos de los productos digitales se pueden cargar por consola (usa
`DIRECT_URL`, `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`):

```bash
npm run digital:archivos -- subir <slug> ./archivo.png "Nombre de descarga.png"
npm run digital:archivos -- listar <slug>
npm run digital:archivos -- quitar <id del archivo>
```

El tipo se toma del contenido (PNG, JPG, WebP, PDF o ZIP, hasta 50 MB). Un archivo que ya está en
algún pedido no se puede quitar.

## Tarifas provisorias de Correo Argentino

`npm run envios:tarifas-correo` (usa `DIRECT_URL`) agrega la tarifa de Correo Argentino a las zonas
Tucumán, NOA y Resto del país: $ 2.700 (3 a 6 días hábiles), $ 4.500 (5 a 8) y $ 5.900 (6 a 10).
Son valores provisorios, editables en Panel > Zonas. El script solo agrega las tarifas que faltan:
una que ya existe, aunque se haya editado, queda como está, así que correrlo de nuevo no cambia
nada. Si una zona no aparece por nombre, lo informa y termina con error, sin tocar esa zona.
