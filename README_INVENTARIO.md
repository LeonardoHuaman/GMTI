# 📦 Manual de Usuario: Módulo de Control de Inventario

El **Módulo de Control de Inventario** ha sido diseñado para gestionar de forma integral los recursos físicos de la empresa. Soporta tanto **activos individuales** (equipos tecnológicos, herramientas grandes con número de serie único) como **bienes fungibles/consumibles** (cables, suministros controlados por cantidad).

A continuación, se detalla el funcionamiento, los conceptos clave y el flujo de trabajo paso a paso.

---

## 🧠 1. Conceptos Clave

Para entender bien el sistema, es importante diferenciar tres conceptos:

1. **Productos (Modelos/Catálogo):** Actúan como la plantilla o modelo de un equipo. Por ejemplo, "Laptop Dell Latitude 5400". No es el equipo físico en sí, sino su definición en el catálogo. Un producto se define como "Activo" (individual) o "Stock" (cantidad).
2. **Activos (Assets):** Son los objetos físicos reales y únicos. Si tienes 5 laptops del modelo anterior, tendrás 5 Activos distintos en el sistema. Cada uno recibe automáticamente un **N° de Activo Único (AST-00000X)** que puede ser usado para etiquetas, códigos QR y seguimiento individual.
3. **Stock (Consumibles):** Es el registro de cantidades. Si tu producto es "Cable HDMI", el sistema no rastrea cada cable por individual, sino que te dice "Tienes 50 unidades en el almacén X".

---

## 🚀 2. Flujo de Trabajo (Paso a Paso)

Sigue estos pasos para comenzar a operar el módulo de inventario desde cero:

### Paso 1: Alimentar el Catálogo (Sección "Productos")

Antes de poder registrar equipos físicos en el almacén o alquilarlos, debes registrarlos en el catálogo.

- Ve a **Inventario > Productos**.
- Haz clic en **Nuevo Producto**.
- Especifica el nombre (ej. Taladro Bosch GSB), marca, modelo.
- **Muy Importante:** Decide si este modelo se controlará como **Activo individual** o como **Stock por cantidad** usando el interruptor en el formulario.

### Paso 2: Registrar Entidades Físicas (Sección "Activos" o "Stock")

Una vez creado el producto en el catálogo, ingresa las unidades físicas:

- **Para Activos (Equipos individuales):**
  Ve a **Activos**, haz clic en "Nuevo Activo", selecciona el producto creado en el paso 1, asigna un número de serie (si tiene), su estado inicial (generalmente _Disponible_) y dónde está ubicado en este momento. Al guardar, el sistema generará automáticamente su código `AST-XXXXXX`.
- **Para Stock (Consumibles):**
  Ve a **Stock**, haz clic en "Agregar Stock", selecciona el producto, la ubicación, la cantidad inicial y el stock mínimo para alertas.

### Paso 3: Registrar Clientes (Sección "Clientes")

Si vas a realizar alquileres o cesión temporal de equipos a terceros:

- Ve a **Clientes**.
- Haz clic en **Nuevo Cliente**.
- Registra el nombre de la empresa o persona, datos de contacto, correo y dirección. Estos estarán disponibles al crear contratos de alquiler.

### Paso 4: Operaciones y Movimientos (Alquileres / Traslados)

Ya tienes tu inventario montado. El día a día consistirá en usar las opciones operativas:

#### A) Alquilar o Prestar un Equipo

- Ve a **Alquileres**.
- Haz clic en **Nuevo Alquiler**.
- Selecciona el **Cliente**, el **Activo Disponible** y la **Fecha de Devolución** acordada (además del costo y depósito si aplica).
- El estado del activo cambiará automáticamente de _Disponible_ a _Alquilado_.
- Cuando el cliente devuelva el equipo, entra a **Alquileres**, ubica el contrato y haz clic en **Devolver**. Selecciona a qué almacén o ubicación física retornó. El activo volverá a estar _Disponible_.

#### B) Mover un Equipo Internamente

- En la sección **Activos**, ubica el equipo.
- Haz clic en el ícono de las dos flechas (⇄ Transferir).
- Selecciona la nueva ubicación. Esto quedará registrado automáticamente en el historial de ese activo.

#### C) Mantenimiento y Bajas

- En **Activos**, si un equipo falla, puedes usar el ícono de la llave inglesa (🔧) para enviarlo a **Mantenimiento**.
- Si el equipo se avería irremediablemente o se descarta de la empresa, usa el ícono (⚠️) para **Marcarlo como Dañado** o el de retorno para pasarlo al estado **Retirado**.

#### D) Ajustar Consumibles

- En **Stock**, si ingresa una compra de cables o si se gasta material, haz clic en el botón verde con símbolos **(+/−)**.
- Introduce la cantidad a sumar (positivo) o restar (negativo, ej. `-5`). El sistema ajustará la cantidad y alertará si cae por debajo del mínimo configurado.

---

## 📊 3. Monitoreo (Sección "Resumen")

El tablero principal (**Inventario > Resumen**) es el corazón de monitoreo:

- **Indicadores en Tiempo Real:** El sistema cuenta con tecnología en vivo (Realtime de Supabase). Si alguien alquila un equipo en otra computadora, el dashboard sumará "1" al contador de "Alquilados" al instante y sin recargar la página.
- **Alertas de Vencimiento:** Muestra un panel en rojo con todos los contratos de alquiler que han superado su fecha de devolución acordada.
- **Distribución de Estados:** Una barra visual te mostrará rápidamente la proporción de equipos Disponibles vs. Alquilados vs. Dañados.
- **Historial Reciente:** Una lista tipo "timeline" que te indicará cualquier movimiento en toda la empresa (transferencias, nuevos ingresos, averías y devoluciones).

---

## 🔒 4. Trazabilidad Imborrable

La base de datos está diseñada con una tabla de historial "append-only" (solo de adición). **Cada vez que un equipo cambia de estado, se altera su stock, o se mueve de ubicación, el sistema guarda una marca de tiempo y el motivo en el historial de la base de datos.** Nunca se pierde la trazabilidad de un activo individual de gran valor a nivel Backend.
