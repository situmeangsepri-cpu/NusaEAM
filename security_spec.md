# Spesifikasi Keamanan Firestore — NusaEAM

## Invarian Data
1. Semua dokumen wajib terikat pada `ownerId == request.auth.uid` saat pembuatan.
2. Pengguna tidak dapat menetapkan atau meningkatkan perannya sendiri menjadi `admin` atau `manager` di `/users/{userId}`.
3. Informasi PII (`email`, `phone`) diisolasi ke `/users/{userId}/private/{docId}` dan hanya dapat dibaca oleh pemilik atau admin.
4. Work Order yang sudah mencapai status terminal `Selesai` terkunci dari perubahan kecuali oleh admin.
5. Semua ID dokumen wajib memenuhi pola `^[a-zA-Z0-9_\-]+$` dengan panjang maksimum 128 karakter.
6. Semua timestamp `createdAt` dan `updatedAt` divalidasi dengan `request.time`.
7. Operasi tulis wajib `request.auth.token.email_verified == true`.
8. Tidak ada blanket read tanpa autentikasi atau evaluasi identitas/peran.

## 12 Payload Uji (Dirty Dozen)
1. **Self-Admin Escalation**: Pengguna baru membuat `/users/u1` dengan `role: "admin"` → DITOLAK.
2. **Role Tampering**: Teknisi memperbarui `/users/u1` mengubah `role` menjadi `"manager"` → DITOLAK.
3. **Cross-User PII Read**: Pengguna `u2` membaca `/users/u1/private/info` → DITOLAK.
4. **Unverified Write**: Pengguna dengan `email_verified: false` membuat aset → DITOLAK.
5. **Shadow Field Injection**: Membuat aset dengan field tambahan `isVerified: true` → DITOLAK.
6. **ID Poisoning**: Membuat aset dengan ID 300 karakter berisi simbol ilegal → DITOLAK.
7. **Owner Spoofing**: Pengguna `u1` membuat Work Order dengan `ownerId: "u2"` → DITOLAK.
8. **Fake Timestamp**: Membuat aset dengan `createdAt` masa depan dari klien → DITOLAK.
9. **Terminal State Bypass**: Teknisi mengubah Work Order berstatus `"Selesai"` kembali ke `"Terjadwal"` → DITOLAK.
10. **Value Poisoning**: Memperbarui `healthScore` aset menjadi string `"tinggi"` → DITOLAK.
11. **Oversized String**: Mengirim `mitigationPlan` sepanjang 5000 karakter → DITOLAK.
12. **Unauthenticated List**: Query daftar `/organizations/default-org/assets` tanpa login → DITOLAK.
