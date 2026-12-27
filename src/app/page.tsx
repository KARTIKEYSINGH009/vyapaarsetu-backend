export default function Home() {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: 32 }}>
      <h1>VyapaarSetu API</h1>
      <p>Backend service. The product website lives in the frontend repository.</p>
      <p>Health check: <a href="/api/health">/api/health</a></p>
    </main>
  );
}
