// What Cloudflare runs: the share Worker behind the shared origin shield
// (retries and last good copy when GitHub Pages answers 5xx).
import { wrapWorker } from './shield_lib.js';
import inner from './worker.js';

export default wrapWorker(inner);
