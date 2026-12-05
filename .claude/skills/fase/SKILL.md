---
name: fase
description: Ejecuta una fase del roadmap de ArkaFood (sección 13 de docs/ESPECIFICACION.md) de principio a fin, con plan, implementación, pruebas y bitácora. Solo se usa cuando el usuario escribe /fase seguido del número.
argument-hint: "<número de fase, de 0 a 6>"
disable-model-invocation: true
---

# Fase $ARGUMENTS de ArkaFood

Sigue estos pasos en orden:

1. Lee `CLAUDE.md`, `docs/PROGRESO.md` y, en `docs/ESPECIFICACION.md`, la Fase $ARGUMENTS de la sección 13 junto con todas las secciones que esa fase necesite (reglas, modelo de datos, API, pantallas y diseño). Si la fase usa el dataset, lee también `data/README_DATOS.md`. El prompt detallado de esta fase está en `docs/PROMPTS_CLAUDE_CODE.md`: úsalo como checklist.
2. Revisa en `docs/PROGRESO.md` que las fases anteriores estén completas. Si alguna no lo está, avísame y detente.
3. Presenta un plan breve: objetivo, archivos a crear o modificar, migraciones, endpoints, pantallas, pruebas, dependencias nuevas (justificadas) y dudas. Espera mi aprobación antes de escribir código.
4. Implementa en pasos pequeños. Después de cada paso relevante, corre las pruebas del área afectada.
5. Al terminar, corre lint, typecheck y pruebas de `apps/api` y `apps/web`, y corrige hasta que todo pase. Nunca borres ni debilites una prueba para que pase.
6. Recorre uno por uno los criterios de aceptación de la fase y dime cómo verificarlos a mano (URLs, datos de prueba y qué debería ver).
7. Actualiza `docs/PROGRESO.md` (estado, decisiones, pendientes y problemas conocidos) y la sección "Comandos" de `CLAUDE.md` si cambió algo.
8. Propón el mensaje de commit con Conventional Commits en inglés.

No modifiques valores nutricionales dentro de `data/`.
