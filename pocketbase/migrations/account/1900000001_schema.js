/// <reference path="../pb_data/types.d.ts" />
// Skema account-service: users (bawaan) + peran, rombongan, anggota
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new SelectField({ name: "peran", maxSelect: 1, values: ["wisatawan", "pemilik_tempat", "warga_lokal"] }));
  app.save(users);

  return app.importCollections([
    {
      id: "pbc_culirombon1",
      name: "rombongan",
      type: "base",
      listRule: "pemilik = @request.auth.id",
      viewRule: "pemilik = @request.auth.id",
      createRule: "@request.auth.id != '' && @request.body.pemilik = @request.auth.id",
      updateRule: "pemilik = @request.auth.id",
      deleteRule: "pemilik = @request.auth.id",
      fields: [
        { name: "pemilik", type: "relation", required: true, maxSelect: 1, cascadeDelete: true, collectionId: users.id },
        { name: "nama", type: "text", required: true, min: 3, max: 80 },
        { name: "kota_tujuan", type: "text", max: 80 },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
    },
    {
      id: "pbc_culianggota",
      name: "anggota",
      type: "base",
      listRule: "rombongan.pemilik = @request.auth.id",
      viewRule: "rombongan.pemilik = @request.auth.id",
      createRule: "@request.auth.id != '' && @request.body.rombongan.pemilik = @request.auth.id",
      updateRule: "rombongan.pemilik = @request.auth.id",
      deleteRule: "rombongan.pemilik = @request.auth.id",
      fields: [
        { name: "rombongan", type: "relation", required: true, maxSelect: 1, cascadeDelete: true, collectionId: "pbc_culirombon1" },
        { name: "nama", type: "text", required: true, min: 2, max: 60 },
        { name: "persona", type: "select", required: true, maxSelect: 1, values: ["umum", "balita", "lansia", "kursi_roda"] },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
    },
  ], false);
}, (app) => {});
