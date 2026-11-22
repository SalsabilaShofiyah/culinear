/// <reference path="../pb_data/types.d.ts" />
// Skema review-service: ulasan berlabel persona
migrate((app) => {
  return app.importCollections([
    {
      id: "pbc_culiulasan1",
      name: "ulasan",
      type: "base",
      listRule: "",
      viewRule: "",
      createRule: "",
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: "tempat_id", type: "text", required: true, max: 15 },
        { name: "penulis", type: "text", required: true, min: 2, max: 60 },
        { name: "persona", type: "select", required: true, maxSelect: 1, values: ["umum", "balita", "lansia", "kursi_roda"] },
        { name: "rating", type: "number", required: true, min: 1, max: 5, onlyInt: true },
        { name: "komentar", type: "text", max: 500 },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
    },
  ], false);
}, (app) => {});
