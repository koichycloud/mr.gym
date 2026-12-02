import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Endpoint ligero y público (bajo /kiosco) para que el cliente del kiosco detecte
 * cambios de despliegue en Vercel y actualice la pantalla antes de que expire una Server Action.
 */
export async function GET() {
  const deploymentId =
    process.env.VERCEL_DEPLOYMENT_ID ||
    process.env.VERCEL_GIT_COMMIT_SHA ||
    "local";

  return NextResponse.json(
    {
      ok: true,
      deploymentId,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
      },
    }
  );
}

