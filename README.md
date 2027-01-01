# Dashboard Monitoring Hypercare SLA Central Java

Frontend di-host di **Cloudflare Pages** dari repository GitHub. Endpoint export CSV diproses oleh **Cloudflare Pages Functions** (`/api/export-end`), sedangkan sumber data terhubung ke **Google Apps Script Web App**.

## Struktur Repository

```text
hypercare_sla/
├── public/
│   └── index.html
├── functions/
│   └── api/
│       └── export-end.js
├── apps-script/
│   └── Code.gs
└── README.md
```

- `public/index.html` — frontend dashboard.
- `functions/api/export-end.js` — endpoint Pages Function untuk meneruskan permintaan export ke Apps Script.
- `apps-script/Code.gs` — backend Google Apps Script.
- `README.md` — dokumentasi project dan deployment.

## Konfigurasi Cloudflare

Project ini menggunakan **Cloudflare Pages**, bukan deployment Worker biasa.

Jika deployment dijalankan melalui perintah Wrangler, gunakan:

```bash
npx wrangler pages deploy public --project-name=<NAMA_PROJECT_PAGES>
```

Ganti `<NAMA_PROJECT_PAGES>` dengan nama project yang terdaftar di Cloudflare Pages. Jangan gunakan `npx wrangler deploy` untuk struktur Pages ini.

Folder `functions/` harus tetap berada di root repository agar Pages Functions dapat dikenali. Folder aset statis yang di-deploy adalah `public/`.

## Environment Variables

Atur pada konfigurasi project Cloudflare Pages:

- `APPS_SCRIPT_EXEC_URL` — URL Web App Apps Script yang berakhiran `/exec`.
- `APPS_SCRIPT_TOKEN` — opsional; harus sesuai dengan konfigurasi token di Apps Script.

## Deploy Google Apps Script

1. Salin isi `apps-script/Code.gs` ke project Google Apps Script.
2. Pilih **Deploy → Manage deployments → Edit**.
3. Buat versi baru dan deploy.
4. Pastikan hak akses Web App sesuai kebutuhan integrasi.
5. Simpan URL Web App `/exec` sebagai `APPS_SCRIPT_EXEC_URL` di Cloudflare.

## Catatan

- Jangan memindahkan `functions/` ke dalam `public/`.
- Jangan menyimpan token rahasia di `public/index.html`.
- Setelah perubahan source di-push ke branch production, jalankan deployment Pages sesuai konfigurasi project.
