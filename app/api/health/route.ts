/**
 * Healthcheck público: GET /api/health responde 200 con JSON.
 * No consulta la base ni expone datos; solo confirma que la app responde.
 */
export function GET() {
  return Response.json(
    { status: "ok", servicio: "pedidly", timestamp: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
