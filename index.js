/* Mengirim notifikasi HP ke Admin & Peninjau setiap ada aktivitas baru di audit_log.
   Perlu paket Firebase Blaze (bayar sesuai pemakaian; untuk pemakaian sekecil ini biasanya tetap sangat murah).
   PENTING: ganti 'region' di bawah agar SAMA dengan lokasi database Firestore Bapak
   (lihat di Firebase Console > Firestore > Data; contoh: asia-southeast2 = Jakarta, nam5 = AS). */
const {onDocumentCreated} = require('firebase-functions/v2/firestore');
const admin = require('firebase-admin');
admin.initializeApp();

exports.kirimNotifAktivitas = onDocumentCreated({document: 'audit_log/{id}', region: 'asia-southeast2'}, async (event)=>{
  const log = event.data && event.data.data();
  if(!log) return;
  const db = admin.firestore();
  const snap = await db.collection('perangkat_notif').get();
  const tokens = [];
  snap.forEach(d=>{ const t = d.data(); if(t.token && t.uid !== log.uid) tokens.push(t.token); });   // jangan kirim ke pelakunya sendiri
  if(!tokens.length) return;
  const judul = {tambah:'Data ditambahkan', ubah:'Data diubah', hapus:'Data dihapus'}[log.aksi] || 'Aktivitas data';
  const isi = `${log.nama || 'Petugas'}: ${log.ringkasan || ''}`.slice(0, 180);
  const hasil = await admin.messaging().sendEachForMulticast({tokens, data:{judul, isi, tag:'simpuskeswan-'+(log.aksi||'aktivitas')}});
  // bersihkan token yang sudah tidak berlaku
  const hapus = [];
  hasil.responses.forEach((r,i)=>{ if(!r.success && /registration-token-not-registered|invalid-registration-token/.test(r.error?.code||'')) hapus.push(db.collection('perangkat_notif').doc(tokens[i]).delete()); });
  await Promise.all(hapus);
});
