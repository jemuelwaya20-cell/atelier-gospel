// Contenu (généré par tools/build.py) et index.
import DATA from '../data/content.js';

export const VERSION = DATA.version;
export const RUBS = DATA.rubriques;
export const ITEMS = DATA.items;
export const byId = new Map(ITEMS.map((i) => [i.id, i]));
export const rubOf = (id) => RUBS.find((r) => r.id === id);
export const secOf = (item) => (rubOf(item.r).sections || []).find((s) => s.id === item.sec);
export const itemsOf = (rid) => ITEMS.filter((i) => i.r === rid);
