// Wird von npm test vor jeder Testdatei geladen, siehe package.json

import { SEED, seedRandom } from './zufall.js';

seedRandom(SEED);
