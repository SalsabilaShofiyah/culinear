/// <reference path="../pb_data/types.d.ts" />
// Data uji (bukan data asli) agar API langsung berisi saat pertama dijalankan
migrate((app) => {
  const tempat = app.findCollectionByNameOrId("tempat");
  const hidangan = app.findCollectionByNameOrId("hidangan");
  const data = [
    { nama: "Warung Nasi Ibu Rasti", jenis: "Warisan", kota: "Bandung", alamat: "Jl. Contoh No. 1, Bandung", lat: -6.9175, lng: 107.6191, jam_buka: "07:00", jam_tutup: "20:00",
      fasilitas: "kursi bayi, akses kursi roda, toilet luas",
      cerita: "Resep nasi timbel keluarga ini diwariskan lintas generasi dan dimasak dengan tungku kayu.",
      menu: [["Nasi Timbel Komplit", 28000, "umum"], ["Sayur Asem Leuncang", 12000, "jarang"]] },
    { nama: "Dapur Lodeh Mbah Karto", jenis: "Warisan", kota: "Yogyakarta", alamat: "Jl. Contoh No. 7, Yogyakarta", lat: -7.7971, lng: 110.3688, jam_buka: "08:00", jam_tutup: "21:00",
      fasilitas: "akses kursi roda, meja rendah",
      cerita: "Sayur lodeh dengan bumbu tradisional yang masih disajikan sesuai cara masak desa asalnya.",
      menu: [["Sayur Lodeh Manyung", 22000, "jarang"], ["Gudeg Kendil", 30000, "langka"]] },
    { nama: "Soto Kudus Pak Anam", jenis: "Warisan", kota: "Bandung", alamat: "Jl. Contoh No. 12, Bandung", lat: -6.9034, lng: 107.6186, jam_buka: "06:30", jam_tutup: "15:00",
      fasilitas: "kursi bayi, nursery room",
      cerita: "Soto kerbau khas Kudus yang dibawa perantau dan dijual di sini sejak puluhan tahun lalu.",
      menu: [["Soto Kerbau", 26000, "langka"], ["Sate Kerbau", 24000, "jarang"]] },
    { nama: "Bakmi Legenda Koh Ahong", jenis: "Legenda Lokal", kota: "Bandung", alamat: "Jl. Contoh No. 20, Bandung", lat: -6.9219, lng: 107.6071, jam_buka: "10:00", jam_tutup: "22:00",
      fasilitas: "kursi bayi, toilet luas",
      cerita: "Kedai ini dirintis seorang perantau yang awalnya berjualan keliling dengan pikulan.",
      menu: [["Bakmi Ayam Pangsit", 25000, ""], ["Kwetiau Siram", 27000, ""]] },
    { nama: "Kopi Tubruk Pak Joko", jenis: "Legenda Lokal", kota: "Yogyakarta", alamat: "Jl. Contoh No. 3, Yogyakarta", lat: -7.8014, lng: 110.3647, jam_buka: "05:00", jam_tutup: "23:00",
      fasilitas: "akses kursi roda",
      cerita: "Warung kopi pinggir jalan yang dibuka pendirinya pada awal 1980-an dan kini diteruskan anaknya.",
      menu: [["Kopi Tubruk", 8000, ""], ["Pisang Goreng Madu", 12000, ""]] },
    { nama: "Rooftop Es Krim Senja", jenis: "Kekinian", kota: "Bandung", alamat: "Jl. Contoh No. 45, Bandung", lat: -6.8951, lng: 107.6101, jam_buka: "11:00", jam_tutup: "23:00",
      fasilitas: "nursery room, lift",
      cerita: "Dua sahabat membuka tempat ini pada 2023 dan mengolah es krim dari bahan petani sekitar.",
      menu: [["Es Krim Alpukat Kopi", 32000, ""], ["Waffle Pisang Keju", 30000, ""]] },
  ];
  for (const d of data) {
    const r = new Record(tempat);
    r.set("nama", d.nama); r.set("jenis", d.jenis); r.set("kota", d.kota); r.set("alamat", d.alamat);
    r.set("lat", d.lat); r.set("lng", d.lng); r.set("jam_buka", d.jam_buka); r.set("jam_tutup", d.jam_tutup);
    r.set("fasilitas", d.fasilitas); r.set("cerita", d.cerita); r.set("status_kurasi", "disetujui");
    app.save(r);
    for (const m of d.menu) {
      const h = new Record(hidangan);
      h.set("tempat", r.id); h.set("nama", m[0]); h.set("harga", m[1]);
      if (m[2]) h.set("tingkat_langka", m[2]);
      app.save(h);
    }
  }
}, (app) => {});
