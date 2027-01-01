export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Mascot binary lives in the public frontend repo (snapshot pushes are
// text-only); stream the identical file so git-source deploys keep mascots.
export async function GET() {
  const upstream = await fetch(
    "https://raw.githubusercontent.com/KARTIKEYSINGH009/vyapaarsetu-frontend/main/public/body3.webp",
    { cache: "no-store" }
  );
  if (!upstream.ok) return new Response("Not found", { status: 404 });
  const headers = new Headers();
  headers.set("content-type", "image/webp");
  headers.set("cache-control", "public, max-age=86400");
  return new Response(upstream.body, { status: 200, headers });
}
