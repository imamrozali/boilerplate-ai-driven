# Security Standard (A+ Headers, Frontend, & Backend)

Dokumen ini adalah standar keamanan wajib untuk seluruh kode di `main/web/`, `main/backend/`, dan deployment produksi agar aplikasi mencapai standar **Security Headers Grade A+** serta aman dari sisi kode.

## 1. HTTP Security Headers (Target Grade A+)

Setiap server/reverse proxy produksi (Nginx, Cloudflare, Caddy, Vercel, atau Node/Go backend) wajib mengirim header berikut:

| Header | Nilai Wajib | Tujuan |
| --- | --- | --- |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` | Memaksa HTTPS penuh (HSTS) di produksi |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; upgrade-insecure-requests` | Mencegah XSS, injection, dan clickjacking (sesuaikan `connect-src`/`img-src` secara ketat jika ada API/CDN eksternal) |
| `X-Content-Type-Options` | `nosniff` | Mencegah MIME-type sniffing |
| `X-Frame-Options` | `DENY` | Mencegah clickjacking |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Membatasi kebocoran URL/query sensitif ke origin eksternal |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=(), usb=()` | Mematikan API perangkat keras yang tidak dibutuhkan |
| `Cross-Origin-Opener-Policy` | `same-origin` | Mengisolasi browsing context dari tab eksternal |
| `Cross-Origin-Resource-Policy` | `same-origin` | Mencegah resource dibaca lintas origin tanpa izin |

> Catatan `main/web` & Backend:
> - `main/web/rsbuild.config.ts` menyertakan header dasar untuk dev/preview server, dan `main/web/public/_headers` menyediakan template untuk static/edge hosting.
> - `main/backend/security-headers.example.mjs` menyediakan middleware header Grade A+ langsung di level kode server, dan `main/backend/nginx.security.conf` untuk reverse proxy Nginx.

## 2. Keamanan Kode Frontend (`main/web`)

1. **Anti-XSS & DOM Safety**:
   - Dilarang menggunakan `dangerouslySetInnerHTML`, `eval()`, atau `new Function()`. Jika harus merender HTML eksternal, wajib sanitasi ketat (mis. DOMPurify) terlebih dahulu.
   - Validasi URL dinamis (`href`, `src`): hanya izinkan protokol `https:`, `http:`, `mailto:`, atau path relatif `/`; tolak `javascript:` dan `data:text/html`.
   - Tautan eksternal dengan `target="_blank"` wajib menyertakan `rel="noopener noreferrer"`.
2. **Rahasia & Storage**:
   - Jangan pernah menaruh secret key, private token, atau kredensial di kode frontend maupun environment variable publik.
   - Hindari menyimpan token autentikasi sensitif di `localStorage` jika backend mendukung cookie `HttpOnly; Secure; SameSite=Lax` (atau `Strict`).

## 3. Keamanan Kode Backend (`main/backend`)

1. **Validasi Input, MIME Type & Upload**:
   - Validasi seluruh input (body, query, params, headers) menggunakan schema validator (mis. Zod/Valibot/struct validator) di boundary endpoint sebelum diproses.
   - Batasi ukuran payload request (`body limit`). Untuk upload file: wajib periksa **magic bytes (file signature)** di server (jangan hanya percaya header `Content-Type` atau ekstensi file), gunakan allowlist MIME aman (`image/jpeg`, `image/png`, `image/webp`, `application/pdf`), rename file dengan UUID acak, dan sajikan dengan `X-Content-Type-Options: nosniff` + `Content-Disposition: attachment`.
2. **Database & Anti-SQL Injection**:
   - Wajib gunakan parameterized query / prepared statement / ORM aman (`$1`, `?`). Dilarang keras menyusun query SQL/NoSQL dengan string concatenation/template literal dari input pengguna.
   - Untuk kolom `ORDER BY` / sorting dinamis, wajib gunakan **allowlist** nama kolom & arah (`asc`/`desc`); jangan pernah menginterpolasi input user ke klausa `ORDER BY`.
   - Terapkan prinsip *least privilege* pada user database produksi (hindari hak `SUPERUSER`/`DROP`).
3. **Autentikasi, Otorisasi & Session**:
   - Terapkan pemeriksaan otorisasi (RBAC / ownership check) di setiap endpoint privat, bukan hanya di UI.
   - Hash password dengan `Argon2id` atau `bcrypt` (cost memadai). Bandingkan token/HMAC dengan constant-time comparison.
   - Gunakan cookie session `HttpOnly`, `Secure`, `SameSite=Lax` (atau `Strict`) serta proteksi CSRF untuk state-changing requests.
4. **CORS, Rate Limiting & Error Handling**:
   - CORS wajib menggunakan allowlist origin eksplisit; dilarang `Access-Control-Allow-Origin: *` bersamaan dengan credentials.
   - Terapkan rate limiting pada endpoint auth, form publik, dan API sensitif.
   - Jangan kirim stack trace, query database, atau detail internal server ke client; kembalikan pesan error aman yang terstruktur.

## 4. Proteksi Hasil Build (Anti-Reverse-Engineering)

- **Tanpa Source Map di Produksi**: `main/web/rsbuild.config.ts` menonaktifkan `output.sourceMap` (`js: false`, `css: false`), menghapus `legalComments: 'none'`, serta membuang `console.log`/`debug` via `performance.removeConsole`, sehingga bundle produksi tetap terminifikasi/mangled tanpa peta kode asli.
- **Batasi Logika Sensitif di Backend**: Kode frontend berjalan di browser pengguna sehingga tetap dapat diinspeksi. Seluruh logika bisnis sensitif, algoritma proprietary, validasi harga/izin, dan rahasia **wajib berada di `main/backend/`**, bukan di frontend.

## 5. Supply Chain & Repository Hygiene

- **Zero Hardcoded Credentials**: Dilarang keras menaruh password, API key, secret token, atau connection string berkredensial langsung di kode sumber (gunakan `.env` lokal yang di-ignore `.gitignore` dan *Secret Manager* di produksi; sediakan hanya `.env.example` kosong).
- Sebelum menambah library baru, pelajari dokumentasi resmi, lisensi, dan jalankan audit dependensi (`npm audit --audit-level=high` atau padanannya di backend).
- Data sensitif/PII dilarang disimpan di `localStorage` atau dicatat ke log (wajib *redaction* & kendali `LOG_LEVEL`); gunakan database terenkripsi/cookie `HttpOnly; Secure; SameSite` sesuai kebutuhan persistence.
- Aktifkan aturan `security` dan `a11y` di linter (`biome.json`) tanpa menonaktifkannya sembarangan.
