// A species' global IUCN Red List category and its English Wikipedia article, shown in the field
// guide (in game and on the website) as a label and a link. Labels only: nothing in the sim reads
// `iucn` (0001: habitat, not rarity, decides who lives here). Domestic breeds carry no status, and a
// species not yet assessed simply has none.

export const RED_LIST = Object.freeze({
  LC: 'Least concern', NT: 'Near threatened', VU: 'Vulnerable', EN: 'Endangered',
  CR: 'Critically endangered', EW: 'Extinct in the wild', EX: 'Extinct', DD: 'Data deficient',
});

// the global category's name, or null when it has none
export const redListName = def => (def?.iucn && !def.domestic && RED_LIST[def.iucn]) || null;

// English Wikipedia: the def's own article title, else its scientific name (Wikipedia redirects
// binomials and most trinomials to the species' article)
export function wikiUrl(def) {
  const title = def?.wiki || def?.sci;
  return title ? `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}` : null;
}
