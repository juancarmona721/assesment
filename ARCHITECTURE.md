# Arquitectura de Software

El proyecto sigue los principios de la **Clean Architecture** (Arquitectura Limpia) adaptados a las necesidades del MVP, garantizando una separación clara de responsabilidades y facilitando la mantenibilidad, escalabilidad e inyección de dependencias.

## Capas de la Aplicación

1. **Dominio (Domain):**
   - Contiene las entidades principales del negocio (por ejemplo, `User`, `Message`, `Channel`).
   - Las reglas y la estructura de estas entidades no dependen de ninguna tecnología externa, framework web, ni de la base de datos.
   - En nuestro caso, los modelos encapsulan la estructura esperada de los datos, garantizando la consistencia interna.

2. **Casos de Uso (Use Cases / Application Business Rules):**
   - Implementan la lógica de negocio orquestando el flujo de datos.
   - Ejemplo: `register_user.js` orquesta la validación de contraseñas, encriptación y el almacenamiento, sirviendo de puente entre el controlador y la infraestructura.
   - Estos casos de uso son "delgados", delegando las operaciones críticas (como validaciones complejas de permisos) a la Base de Datos.

3. **Infraestructura (Infrastructure / Frameworks & Drivers):**
   - Implementación técnica de repositorios y herramientas externas.
   - `user_repository.js` y `message_repository.js` implementan las consultas a PostgreSQL.
   - El uso del SDK de OpenAI para la vectorización (RAG) se implementa en esta capa, cumpliendo la regla de ser intercambiable si en un futuro se requiere otro proveedor de IA.

4. **API / Presentación (Controllers & Routers):**
   - Los routers de ExpressJS (`auth_router.js`, `message_router.js`) reciben las peticiones HTTP, validan la entrada básica (como tokens JWT) y delegan el trabajo a los repositorios o casos de uso.
   - Retornan códigos de estado HTTP semánticos y manejan errores de forma uniforme.

## Patrón de Diseño Implementado

Se implementó el patrón **Repository Pattern** y **Dependency Injection**.
- **Por qué:** Permite desacoplar la lógica de acceso a datos de los controladores. Al instanciar las rutas, se inyectan los repositorios en el router (`authRouter(userRepository, tokenGenerator)`). Esto hace que el código sea completamente testeable, ya que se puede pasar un mock del repositorio en pruebas unitarias.

## Decisiones Estructurales
El backend está dividido en dos microservicios / módulos por conveniencia del RAG:
- **Node.js (Express):** Maneja usuarios, autenticación, creación de canales y mensajes tradicionales.
- **Python (FastAPI):** Procesa las consultas semánticas al Copiloto de IA debido al ecosistema superior que ofrece Python para la manipulación de vectores y RAG avanzado.

Ambos se comunican contra la misma base de datos (PostgreSQL), confiando en la robusta seguridad implementada a nivel de tabla (RLS) para prevenir que cualquiera de los dos servicios comprometa la seguridad o lea datos ajenos.
