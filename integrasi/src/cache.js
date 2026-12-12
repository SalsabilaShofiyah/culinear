// Cache memori dengan dua batas umur: "segar" (langsung dipakai) dan "basi" (hanya dipakai saat mitra gangguan).
export class TtlCache {
  constructor({ now = () => Date.now(), max = 500 } = {}) {
    this.now = now;
    this.max = max;
    this.map = new Map();
  }
  set(key, value) {
    if (this.map.size >= this.max) this.map.delete(this.map.keys().next().value);
    this.map.delete(key);
    this.map.set(key, { value, at: this.now() });
  }
  /** Mengembalikan nilai bila umurnya <= maxAgeMs, selain itu undefined. */
  get(key, maxAgeMs) {
    const e = this.map.get(key);
    if (!e) return undefined;
    return this.now() - e.at <= maxAgeMs ? e.value : undefined;
  }
  ageMs(key) {
    const e = this.map.get(key);
    return e ? this.now() - e.at : undefined;
  }
}
