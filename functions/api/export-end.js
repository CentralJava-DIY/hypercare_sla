export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const execUrl = env.APPS_SCRIPT_EXEC_URL;
    if (!execUrl) {
      return new Response(
        JSON.stringify({ ok: false, error: "APPS_SCRIPT_EXEC_URL belum diatur di Cloudflare." }),
        { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }

    const body = await request.json().catch(() => ({}));
    const payload = {
      action: "exportEnd",
      token: env.APPS_SCRIPT_TOKEN || "",
      category: body.category || "NDD",
      filterLead: body.filterLead || "ALL",
      searchQuery: body.searchQuery || ""
    };

    const gasRes = await fetch(execUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      redirect: "follow"
    });

    const text = await gasRes.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      return new Response(
        JSON.stringify({
          ok: false,
          error: "Respons Apps Script bukan JSON (cek deployment / akses Anyone).",
          preview: text.slice(0, 200)
        }),
        { status: 502, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }

    if (!parsed.ok || !parsed.data) {
      return new Response(
        JSON.stringify({ ok: false, error: parsed.error || "Gagal mengambil raw data dari Apps Script." }),
        { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }

    const { fileName, rowCount, csvContent } = parsed.data;
    const safeName = String(fileName || "Resi_Export.csv").replace(/[^a-zA-Z0-9._-]/g, "_");

    return new Response(csvContent || "", {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeName}"`,
        "X-Row-Count": String(rowCount || 0),
        "Cache-Control": "no-store"
      }
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err?.message || String(err) }),
      { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } }
    );
  }
}
