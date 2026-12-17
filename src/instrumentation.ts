/** Вызывается один раз при старте сервера Next.js. Проверка окружения — только в Node.js (не в сборке). */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const { checkRuntimeConfig } = await import("@/server/startup");
  checkRuntimeConfig();
}
