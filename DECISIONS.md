# Decisiones Técnicas y de Diseño

Este documento resume las decisiones técnicas y estrategias de diseño adoptadas en el proyecto para asegurar escalabilidad y seguridad.

- **Paginación Keyset (Cursor):** Se implementó paginación por cursor en lugar de OFFSET tradicional. Esto permite aprovechar los índices de la base de datos y mantener tiempos de consulta muy rápidos sin importar qué tanto baje el usuario en el historial.
- **Arquitectura de Microservicios (Node.js + Python):** Separamos el chat en tiempo real (Node.js) del procesamiento de Inteligencia Artificial (Python/FastAPI) porque Python tiene mejores herramientas para IA y evitamos que procesos pesados bloqueen el servidor de Node.
- **Seguridad en la Base de Datos (RLS):** Toda la validación de quién puede ver qué mensajes o usar qué vectores se hace con Row Level Security directamente en PostgreSQL, para que nadie pueda saltarse los permisos desde el código.
- **Identificadores (SERIAL):** Se usaron IDs enteros secuenciales porque facilitan el orden cronológico y la paginación por cursor (usando < y >).
- **Soft Delete y Triggers:** Cuando borras un mensaje, nunca se elimina del todo, solo se oculta (por temas legales y de auditoría). Para que la IA no se confunda con datos borrados, un Trigger automático elimina físicamente los vectores asociados de la tabla rw_vector.
- **Persistencia de Sesión Segura:** Se utiliza `sessionStorage` para guardar el JWT, lo cual fuerza que la sesión expire si el usuario cierra la pestaña por completo, cumpliendo con los requisitos de seguridad de "solo una sesión por usuario".
- **Clean Architecture:** El backend está dividido en capas (Casos de uso, Infraestructura, API). Esto hizo que fuera mucho más fácil integrar la base de datos sin enredar el código de los endpoints.
