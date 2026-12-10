/**
 * Healthcheck público: GET /api/health responde 200 con JSON.
 * No consulta la base ni expone datos; solo confirma que la app responde.
 * Lo consulta cada 15 minutos .github/workflows/monitor.yml (alerta).
 */
export function GET() {
  return Response.json(
    {
      status: "ok",
      servicio: "pedidly",
      // Commit desplegado: permite saber qué versión respondió.
      version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
      timestamp: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
