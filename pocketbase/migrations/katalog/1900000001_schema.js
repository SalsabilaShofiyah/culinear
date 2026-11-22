/// <reference path="../pb_data/types.d.ts" />
// Skema katalog-service: tempat (kuliner) dan hidangan
migrate((app) => {
  return app.importCollections([
    {
      id: "pbc_culitempat1",
      name: "tempat",
      type: "base",
      listRule: "status_kurasi = 'disetujui'",
      viewRule: "status_kurasi = 'disetujui'",
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: "nama", type: "text", required: true, max: 150 },
        { name: "jenis", type: "select", required: true, maxSelect: 1, values: ["Warisan", "Legenda Lokal", "Kekinian"] },
        { name: "kota", type: "text", required: true, max: 80 },
        { name: "alamat", type: "text", max: 250 },
        { name: "lat", type: "number", min: -90, max: 90 },
        { name: "lng", type: "number", min: -180, max: 180 },
        { name: "jam_buka", type: "text", max: 5 },
        { name: "jam_tutup", type: "text", max: 5 },
        { name: "fasilitas", type: "text", max: 250 },
        { name: "cerita", type: "text", max: 2000 },
        { name: "foto", type: "url" },
        { name: "status_kurasi", type: "select", required: true, maxSelect: 1, values: ["menunggu", "disetujui"] },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
    },
    {
      id: "pbc_culihidang1",
      name: "hidangan",
      type: "base",
      listRule: "",
      viewRule: "",
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: "tempat", type: "relation", required: true, maxSelect: 1, cascadeDelete: true, collectionId: "pbc_culitempat1" },
        { name: "nama", type: "text", required: true, max: 150 },
        { name: "harga", type: "number", required: true, min: 0, onlyInt: true },
        { name: "tingkat_langka", type: "select", maxSelect: 1, values: ["umum", "jarang", "langka"] },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
    },
  ], false);
}, (app) => {});
