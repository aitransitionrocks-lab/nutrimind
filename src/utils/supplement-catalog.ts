interface CatalogEntry {
  name: string;
  asin: string;
}

/**
 * Static catalog mapping supplement identifiers to display names and Amazon ASINs.
 * Replace placeholder ASINs with real ones before production use.
 */
export const SUPPLEMENT_CATALOG: Record<string, CatalogEntry> = {
  whey_protein: {
    name: 'Whey Protein Isolat',
    asin: 'B0XXXXXXXXX',
  },
  vitamin_b12: {
    name: 'Vitamin B12 Komplex',
    asin: 'B0YYYYYYYYY',
  },
  magnesium: {
    name: 'Magnesium Glycinat',
    asin: 'B0ZZZZZZZZZ',
  },
  omega3: {
    name: 'Omega-3 (EPA/DHA)',
    asin: 'B0AAAAAAAAA',
  },
  vitamin_d3_k2: {
    name: 'Vitamin D3 + K2',
    asin: 'B0BBBBBBBBB',
  },
};
