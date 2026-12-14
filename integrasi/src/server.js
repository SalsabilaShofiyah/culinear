import { loadConfig } from './config.js';
import { createApp } from './app.js';

const config = loadConfig();
const faltan = [];
if (!config.berangkatpas.key) faltan.push('BERANGKATPAS_API_KEY');
if (!config.stepsafe.key) faltan.push('STEPSAFE_API_KEY');
if (faltan.length) console.warn(`Peringatan: ${faltan.join(', ')} belum diisi, sumber terkait akan berstatus unavailable.`);
createApp({ config }).listen(config.port, () => console.log(`culinear-integrasi mendengarkan di port ${config.port}`));
