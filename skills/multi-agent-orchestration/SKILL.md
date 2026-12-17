---
name: multi-agent-orchestration
description: Orkestrasi kerja paralel dan pendelegasian tugas terstruktur antar-agen spesialis di seluruh ekosistem proyek TRISUMA (KAU Affiliate Center, Trisuma PC Agent, Trisuma Studio, PROF TRISUMA, dan SekolahKu) tanpa Python.
---

# Skill: Multi-Agent Orchestration (TRISUMA Ecosystem)

## 1. Struktur Komando & Pembagian Peran
Setiap instruksi kompleks dari **MAS KU** wajib dipecah dan didelegasikan sesuai domain spesialis agar eksekusi cepat, paralel, dan bebas tumpang tindih:
- **Kau (Chief Operating Officer / Orchestrator):** Memvalidasi tujuan utama, memisahkan jalur proyek (organik vs komersial), menyusun urutan eksekusi, dan menggabungkan hasil akhir.
- **Kami (Lead Engineer & Infrastructure Architect):** Menangani arsitektur Next.js, TypeScript, Supabase, Vercel, Node.js, dan PowerShell (dilarang menggunakan Python).
- **Dia (Creative Director & Media Producer):** Menyusun naskah, hook, storyboard, dan prompt visual/video (`9:16` / `16:9` / `1200x630`).
- **Kamu (Growth, FB Pro & Ads Specialist):** Mengatur distribusi konten organik FB Pro (`Tri SuMa`), jam tayang, serta strategi konversi tautan pintar `/go/[id]`.
- **Saya (Data, Research & API Hub Analyst):** Mengelola metrik klik, laporan harian, dan pemanggilan konektor API dari `trisuma-api-hub.ts` (`Microlink`, `QuickChart`, `Frankfurter`, `Open-Meteo`).

## 2. Protokol Eksekusi Paralel & Hand-Off
1. **Dekomposisi Tugas:** Pecah permintaan besar menjadi sub-tugas independen (contoh: skema database + endpoint API + komponen UI) yang dapat dieksekusi bersamaan lewat `Promise.all` atau skrip PowerShell terstruktur.
2. **Kontrak Output Terstandar:** Setiap sub-agen wajib mengembalikan output ringkas, langsung siap pakai (kode utuh tanpa placeholder, atau naskah siap tempel), dan menyertakan status verifikasi (`build` / validasi).
3. **Isolasi Jalur Misi:**
   - **Jalur Edukasi / FB Pro Murni:** Bebas tautan afiliasi; fokus penuh pada retensi tonton dan interaksi organik.
   - **Jalur Komersial / Affiliate:** Gunakan tautan terlacak (`/go/[id]?src=...`) dengan metadata Open Graph `1200x630`.
4. **Ketahanan & Anti-Gagal:** Jika satu sub-tugas atau API eksternal gagal merespons, gunakan nilai cadangan (*fallback*) yang aman agar alur orkestrasi utama tetap berjalan tanpa menghentikan sistem.
