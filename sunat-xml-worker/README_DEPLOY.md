# GMTI SUNAT XML Worker — Despliegue en Google Cloud Run (Gratis)

Este microservicio recibe desde la Edge Function `sync-sire-ventas` de Supabase únicamente las facturas emitidas nuevas que aún no tienen descripción, descarga su XML oficial desde SEE-SOL usando Playwright/Chromium y devuelve la `descripcion` real (y el número de orden si está en el XML).

> **Seguridad:** Todas las peticiones requieren la cabecera `X-Worker-Secret`. Si SUNAT muestra un CAPTCHA, el servicio se detiene limpiamente y devuelve `captcha_required` (nunca intenta saltarse un CAPTCHA).

---

## Paso 1: Desplegar en Google Cloud Run (capa gratuita)

Puedes hacerlo desde **Google Cloud Shell** (en el navegador, sin instalar nada en tu PC) o desde tu terminal si tienes `gcloud` instalado:

1. Entra a https://console.cloud.google.com/ y crea (o selecciona) un proyecto (ej. `gmti-sunat-worker`).
2. Activa las APIs **Cloud Run API** y **Cloud Build API**.
3. Abre una terminal dentro de esta carpeta `sunat-xml-worker` (en Cloud Shell puedes subir esta carpeta con *Upload folder*) y ejecuta:

```bash
# 1. Inicia sesión y selecciona tu proyecto
gcloud auth login
gcloud config set project TU_PROJECT_ID

# 2. Genera una clave secreta aleatoria y despliega en Cloud Run (us-east1 o southamerica-east1)
gcloud run deploy gmti-sunat-xml-worker \
  --source . \
  --region southamerica-east1 \
  --memory 1Gi \
  --cpu 1 \
  --timeout 120 \
  --max-instances 1 \
  --min-instances 0 \
  --allow-unauthenticated \
  --set-env-vars "WORKER_SECRET=CAMBIA_ESTA_CLAVE_SECRETA_LARGA"
```

> **Tip:** Usar `--region southamerica-east1` (São Paulo) mejora la latencia hacia SUNAT Perú y mantiene la capa gratuita mensual (180,000 vCPU-s y 360,000 GiB-s gratis/mes; al usar `--min-instances 0` se apaga cuando no se usa y cuesta \$0/mes).

4. Al terminar, Cloud Run te dará una URL parecida a:
   `https://gmti-sunat-xml-worker-xxxxxx-rj.a.run.app`
   Verifica que responde abriendo `https://TU_URL/health` → debe mostrar `{"ok":true}`.

---

## Paso 2: Conectar con Supabase (GMTI)

En el panel de Supabase de GMTI (**Project Settings → Edge Functions → Secrets**), agrega estos 2 secretos:

- `XML_WORKER_URL` = `https://gmti-sunat-xml-worker-xxxxxx-rj.a.run.app` *(sin barra al final)*
- `XML_WORKER_SECRET` = `CAMBIA_ESTA_CLAVE_SECRETA_LARGA` *(la misma que pusiste en Cloud Run)*

¡Listo! La próxima vez que presiones **Actualizar SUNAT** en **Facturas**, `sync-sire-ventas` llamará automáticamente a tu worker en Cloud Run y completará las descripciones reales de tus facturas nuevas.
