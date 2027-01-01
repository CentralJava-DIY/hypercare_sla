# Dashboard Monitoring Hypercare SLA Central Java

Frontend di-host di **Cloudflare Pages** (dari repo **GitHub**), export CSV raw data diproksi lewat **Cloudflare Pages Function** (`/api/export-end`), dan data sumber diambil dari **Google Apps Script Web App**.

## Struktur File
- `index.html` — Dashboard UI, filter Area Lead/Branch, sorting, copy image WA, dan export CSV.
- `functions/api/export-end.js` — Proxy server-side ke Apps Script `/exec` (menghindari CORS error di browser).
- `apps-script/Code.gs` — Backend Apps Script (`doGet`, `doPost`, `exportEndSource`, `onEdit`).

## Langkah Deploy
1. **Apps Script:** Salin `apps-script/Code.gs` ke proyek Apps Script, lalu **Deploy → Manage deployments → Edit → New version → Deploy** dengan **Who has access: Anyone**.
2. **GitHub:** Push `index.html`, `functions/api/export-end.js`, dan `apps-script/Code.gs`.
3. **Cloudflare Pages:** Hubungkan repo GitHub ke Pages, lalu atur Environment Variables:
   - `APPS_SCRIPT_EXEC_URL` = URL `/exec` Apps Script
   - `APPS_SCRIPT_TOKEN` = opsional (samakan dengan `API_KEY` di `Code.gs`)
