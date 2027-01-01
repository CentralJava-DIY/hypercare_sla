# Dashboard Monitoring Hypercare SLA Central Java

Dashboard frontend disajikan sebagai Cloudflare Worker Static Assets dari `public/`. Endpoint export diproses langsung oleh Worker di `src/index.js` pada route `/api/export-end`, lalu diteruskan ke Google Apps Script Web App.

## Struktur Repository

```text
hypercare_sla/
├── public/
│   └── index.html
├── src/
│   └── index.js
├── functions/
│   └── api/
│       └── export-end.js
├── apps-script/
│   └── Code.gs
├── wrangler.jsonc
└── README.md
```

- `public/index.html` — frontend dashboard.
- `src/index.js` — Worker entry point, menangani API export dan meneruskan request non-API ke static assets.
- `wrangler.jsonc` — konfigurasi Worker dan direktori static assets.
- `functions/api/export-end.js` — versi Pages Function yang dipertahankan sebagai referensi jika project kelak dipindahkan ke Cloudflare Pages.
- `apps-script/Code.gs` — backend Google Apps Script.

## Cloudflare Workers Builds

Repository ini saat ini menggunakan **Cloudflare Workers Builds** dan domain `workers.dev`, bukan Pages deployment.

Konfigurasi build:
- Build command: `exit 0` (atau kosong jika diperbolehkan).
- Deploy command: `npx wrangler deploy`.
- Root directory: `/`.

Jangan gunakan `npx wrangler pages deploy` pada project Worker ini.

## Environment Variables / Secrets

Tambahkan pada Worker `hypercare-sla`:
- `APPS_SCRIPT_EXEC_URL` — URL Google Apps Script Web App yang berakhiran `/exec`.
- `APPS_SCRIPT_TOKEN` — opsional; harus sama dengan `API_KEY` pada `apps-script/Code.gs` jika API_KEY diisi.

## Google Apps Script

1. Salin `apps-script/Code.gs` ke project Apps Script.
2. Deploy sebagai Web App dan gunakan URL `/exec`.
3. Pastikan hak akses Web App sesuai kebutuhan integrasi.
4. Simpan URL `/exec` sebagai `APPS_SCRIPT_EXEC_URL` pada Worker.

## Export endpoint

Frontend memanggil `POST /api/export-end`. Worker menerima `category`, `filterLead`, dan `searchQuery`, lalu meminta CSV ke Apps Script. File CSV dikembalikan sebagai attachment.

