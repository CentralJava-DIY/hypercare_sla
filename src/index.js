export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/export-end") {
      if (request.method !== "POST") {
        return new Response("Method Not Allowed", {
          status: 405,
          headers: { Allow: "POST", "Content-Type": "text/plain; charset=utf-8" }
        });
      }

      try {
        const execUrl = env.APPS_SCRIPT_EXEC_URL;
        if (!execUrl) {
          return Response.json(
            { ok: false, error: "APPS_SCRIPT_EXEC_URL belum diatur pada Worker." },
            { status: 500 }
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

        const gasResponse = await fetch(execUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payload),
          redirect: "follow"
        });

        const raw = await gasResponse.text();
        let parsed;
        try {
          parsed = JSON.parse(raw);
        } catch {
          return Response.json(
            {
              ok: false,
              error: "Respons Apps Script bukan JSON. Periksa deployment Web App dan aksesnya.",
              preview: raw.slice(0, 200)
            },
            { status: 502 }
          );
        }

        if (!parsed.ok || !parsed.data) {
          return Response.json(
            { ok: false, error: parsed.error || "Gagal mengambil raw data dari Apps Script." },
            { status: 400 }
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
      } catch (error) {
        return Response.json(
          { ok: false, error: error?.message || String(error) },
          { status: 500 }
        );
      }
    }

    // Serve the existing dashboard from /public for every non-API request.
    return env.ASSETS.fetch(request);
  }
};
