# Backend REST API — Sistem Informasi PPDB Pondok Pesantren Humairah

Layanan REST API backend modular menggunakan **Node.js (18+)**, **Express.js**, dan **MySQL 8+** dengan driver **`mysql2/promise` murni (tanpa ORM)** serta 100% *parameterized SQL*.

---

## 1. Prasyarat & Instalasi Cepat

### Prasyarat
- Node.js `>= 18.0.0`
- MySQL `8.0+` (lokal via Laragon / XAMPP / MySQL Service)

### Langkah Menjalankan
```bash
cd backend
npm install
```

Salin template konfigurasi lingkungan:
```bash
cp .env.example .env
```
Sesuaikan nilai di `backend/.env` (terutama `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `CORS_ORIGIN`, dan `JWT_SECRET`).

Jalankan seed database (idempotent — aman dijalankan berulang kali):
```bash
npm run seed
```
Perintah ini membuat database `ppdb_humairah_db` beserta seluruh 10 tabel, data demo, serta memperbarui `password_hash` menggunakan `bcryptjs.hash(..., 10)`.

Jalankan server:
```bash
# Mode development (auto-reload Node --watch)
npm run dev

# Mode standar
npm start
```

Jalankan pengujian End-to-End penuh (seluruh 24 endpoint, rollback transaksi, lockout, upload & RBAC):
```bash
npm test
```

### Akun Demo Default (Hasil `npm run seed`)
| Peran (`role_code`) | Email | Kata Sandi | Hak Akses |
|---|---|---|---|
| `admin_panitia` | `admin@gmail.com` | `hm123` | Akses penuh seluruh panel panitia |
| `kepala_sekolah` | `kepsek@gmail.com` | `kepsek123` | *Read-only* Dashboard, Data Pendaftar, CSV, Histori Validasi & Laporan |

---

## 2. Daftar Lengkap Endpoint (`/api/v1`)

Seluruh respons JSON menggunakan amplop seragam `{ success, message, data, meta }`.

| No | Method | Path | Akses | Modul UI |
|---|---|---|---|---|
| 1 | `GET` | `/api/v1/health` | Public | Health Probe |
| 2 | `GET` | `/api/v1/public/info` | Public | `F02`, `F13` |
| 3 | `GET` | `/api/v1/programs` | Public | `F02`, `F03` |
| 4 | `GET` | `/api/v1/bank-accounts` | Public | `F05` |
| 5 | `POST` | `/api/v1/auth/login` | Public | `F07` |
| 6 | `GET` | `/api/v1/auth/me` | Admin & Kepsek | `F01`, `F07` |
| 7 | `POST` | `/api/v1/auth/logout` | Admin & Kepsek | `F01`, `F07` |
| 8 | `GET` | `/api/v1/dashboard/summary` | Admin & Kepsek | `F08` |
| 9 | `GET` | `/api/v1/dashboard/notifications` | Admin & Kepsek | `F01`, `F08` |
| 10 | `POST` | `/api/v1/applicants` | Public | `F03` |
| 11 | `GET` | `/api/v1/applicants/status/:registrationNo` | Public | `F03`–`F05` |
| 12 | `GET` | `/api/v1/applicants/:registrationNo/documents` | Public | `F04` |
| 13 | `POST` | `/api/v1/applicants/:registrationNo/documents` | Public (`multipart`) | `F04` |
| 14 | `DELETE` | `/api/v1/applicants/:registrationNo/documents/:docCategory` | Public | `F04` |
| 15 | `GET` | `/api/v1/applicants/:registrationNo/payment` | Public | `F05` |
| 16 | `POST` | `/api/v1/applicants/:registrationNo/payment` | Public (`multipart`) | `F05` |
| 17 | `GET` | `/api/v1/applicants` | Admin & Kepsek | `F09` |
| 18 | `GET` | `/api/v1/applicants/export` | Admin & Kepsek (`text/csv`) | `F09` |
| 19 | `GET` | `/api/v1/applicants/:id` | Admin & Kepsek | `F09` |
| 20 | `PATCH` | `/api/v1/applicants/:id` | Admin Only | `F09` |
| 21 | `DELETE` | `/api/v1/applicants/:id` | Admin Only | `F09` |
| 22 | `GET` | `/api/v1/applicants/:id/card` | Admin Only | `F06` |
| 23 | `GET` | `/api/v1/validations?scope=Berkas\|Pembayaran` | Admin Only | `F10` |
| 24 | `PATCH` | `/api/v1/validations/:applicantId` | Admin Only | `F10` |
| 25 | `GET` | `/api/v1/validations/:applicantId/histories` | Admin & Kepsek | `F10` |
| 26 | `GET` | `/api/v1/whatsapp/templates` | Admin Only | `F11` |
| 27 | `POST` | `/api/v1/whatsapp/send` | Admin Only | `F11` |
| 28 | `GET` | `/api/v1/whatsapp/logs` | Admin Only | `F11` |
| 29 | `GET` | `/api/v1/reports/summary` | Admin & Kepsek | `F12` |
| 30 | `PATCH` | `/api/v1/settings` | Admin Only | Pengaturan |

File berkas dan bukti pembayaran yang diunggah dapat diakses melalui static path `GET /uploads/documents/...` dan `GET /uploads/payments/...`.

---

## 3. Panduan Integrasi Frontend React (Vite)

### 3.1 Konfigurasi Environment Frontend
Pada proyek frontend React + Vite, buat file `.env` (atau `.env.local`):
```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
```
Pastikan `CORS_ORIGIN` pada `backend/.env` menyertakan URL dev server frontend (bawaan: `http://localhost:5173`, mendukung multi-origin dipisahkan koma).

### 3.2 Contoh Helper Client (`apiClient.js`)
```js
const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

export async function apiFetch(path, { method = 'GET', body, token, isFormData = false } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!isFormData && body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });

  const payload = await res.json();
  if (!res.ok) {
    const err = new Error(payload.message || 'Permintaan gagal diproses.');
    err.status = res.status;
    err.meta = payload.meta;
    throw err;
  }
  return payload;
}
```

### 3.3 Catatan Integrasi Penting per Fitur
1. **Login Admin (`F07`):** Tangani status `401` (`meta.remaining_attempts`) dan `423` (`meta.retry_after_seconds`) untuk menampilkan hitungan mundur kunci formulir 30 detik secara sinkron dengan database.
2. **Upload Berkas (`F04`) & Bukti Bayar (`F05`):** Kirim `FormData` tanpa mengatur header `Content-Type` secara manual:
   - Berkas: field `doc_category` (`photo` | `kk` | `akta` | `ijazah`) + field `file` (maks. 2 MB, `.jpg`/`.jpeg`/`.png`/`.pdf`).
   - Pembayaran: field `payment_method`, `bank_code`, `reference_code` (opsional) + field `proof_file`.
3. **Ekspor CSV (`F09`):** Ambil `GET /api/v1/applicants/export` dengan header `Authorization: Bearer <token>`, baca sebagai `res.blob()`, lalu picu unduhan file `.csv`.
4. **WhatsApp Gateway (`F11`):** Mendukung 3 mode pada `backend/.env`:
   - `WA_GATEWAY_MODE=simulation` (default `.env.example`, mencatat log simulasi lokal `SIMULATED_OK_200`).
   - `WA_GATEWAY_MODE=fonnte` (terhubung ke Fonnte API `https://api.fonnte.com/send` menggunakan `WA_GATEWAY_TOKEN` di `backend/.env`).
   - `WA_GATEWAY_MODE=http` (webhook HTTP generik via `WA_GATEWAY_URL` & `WA_GATEWAY_TOKEN`).

---

## 4. Ringkasan Standar Keamanan & Arsitektur
- **Layered Architecture:** `routes/` → `controllers/` → `services/` → `repositories/`.
- **SQL Injection Prevention:** 100% query memakai `pool.execute` / `connection.execute` berparameter; tanpa ORM dan tanpa konkatenasi input pengguna.
- **Transaksi Atomik:** Pendaftaran calon santri + tagihan awal, validasi berkas/pembayaran + sinkronisasi `applicants` + `validation_histories`, serta pembaruan multi-setting dibungkus `withTransaction()`.
- **HTTP & File Security:** `helmet`, `cors` whitelisted, limit JSON `1 MB`, validasi ketat MIME + ekstensi + batas `2 MB` pada `multer`, serta sanitasi *CSV formula injection*.
