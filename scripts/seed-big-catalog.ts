/**
 * Seed Varnelo Galleria's Algolia index from big-catalog.json (5,136 records / 1,700 groups).
 *
 * Why this file exists instead of reusing scripts/seed-catalog.ts as-is:
 * big-catalog.json records are NOT in ProductRecord shape — they have no
 * `variants`, `color_hex`, `sku` or `stock_count` (they use `stock`), and the
 * price differs between variants of the same group. Pushing them raw would
 * still render (ProductCard falls back to color_hex/stock_count), but the
 * colour-variant dots would be missing, the colour swatch hex would be
 * undefined, and sort-by-price would be inconsistent because distinct=1
 * picks one variant per group while each variant carries a different price.
 * This script maps every group into the exact shape seed-catalog.ts writes.
 *
 * Usage (from the varnelo-galleria repo root):
 *   1. Put big-catalog.json OUTSIDE the repo, e.g. D:\react projs\varnelo-data\big-catalog.json
 *      or D:\react projs\ortho-pulse\dist\big-catalog.json
 *      (never commit it — it is 3.1 MB and the data lives in Algolia after seeding).
 *   2. Run:  npm run seed:big
 *      Or with an explicit path:  npx tsx scripts/seed-big-catalog.ts D:\react projs\ortho-pulse\dist\big-catalog.json
 *      Or to replace the old 211-record catalog instead of adding to it:
 *              npx tsx scripts/seed-big-catalog.ts --replace
 *      Default (no --replace) only upserts the 5,136 records — the old 211
 *      Faker records stay in the index alongside them (~5,347 total).
 *
 * Env: same as seed-catalog.ts — NEXT_PUBLIC_ALGOLIA_APP_ID,
 * ALGOLIA_ADMIN_KEY and NEXT_PUBLIC_ALGOLIA_INDEX_NAME in .env.local.
 * Index settings, replicas and synonyms are identical to seed-catalog.ts.
 */
import { algoliasearch } from 'algoliasearch';
import * as dotenv from 'dotenv';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

dotenv.config({ path: '.env.local' });

const APP_ID = process.env.NEXT_PUBLIC_ALGOLIA_APP_ID;
const ADMIN_KEY = process.env.ALGOLIA_ADMIN_KEY;
const INDEX_NAME = process.env.NEXT_PUBLIC_ALGOLIA_INDEX_NAME || 'varnelo_products';

// All 15 colours present in big-catalog.json, mapped to a hex each.
// (The original 6-colour PALETTE in seed-catalog.ts does not cover these.)
const COLOR_HEX: Record<string, string> = {
  Beige: '#D8CBB8',
  Black: '#14181F',
  Burgundy: '#6D1A2D',
  'Charcoal Grey': '#3A3F44',
  'Crimson Red': '#C1272D',
  'Forest Emerald': '#0F5C4C',
  'Mustard Yellow': '#D9A441',
  'Natural White': '#F3F1EC',
  'Navy Blue': '#1E2D4A',
  'Olive Green': '#6B7C3F',
  'Royal Blue': '#1E40AF',
  'Slate Grey': '#64748B',
  Tan: '#C19A6B',
  Teal: '#0F766E',
  White: '#FFFFFF',
};

interface BigCatalogRecord {
  objectID: string;
  product_group_id: string;
  title: string;
  brand: string;
  category: string;
  color: string;
  description: string;
  price: number;
  sizes: string[];
  stock: number;
  in_stock: boolean;
  margin_score: number;
  is_pinned: boolean;
  image: string;
  images?: string[];
}

function loadCatalog(): BigCatalogRecord[] {
  const args = process.argv.slice(2).filter((a) => a !== '--replace');
  const defaultLocalPath = resolve(__dirname, '..', 'varnelo-data', 'big-catalog.json');
  const externalDistPath = resolve(__dirname, '..', '..', 'ortho-pulse', 'dist', 'big-catalog.json');
  const filePath = args[0]
    ? resolve(args[0])
    : existsSync(defaultLocalPath)
    ? defaultLocalPath
    : externalDistPath;

  const raw = readFileSync(filePath, 'utf-8');
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error(`Expected a JSON array in ${filePath}`);
  return parsed as BigCatalogRecord[];
}

/**
 * Map raw records to the ProductRecord shape the storefront expects.
 * - One group price: the first variant's price (the raw file varies price
 *   per variant, which would make sort-by-price inconsistent under distinct=1).
 * - variants[] rebuilt from the group's sibling records, so the colour dots
 *   and Quick View work exactly like the 211-record catalog.
 * - stock -> stock_count, colour -> color_hex via COLOR_HEX.
 * - brand is kept as-is (23 brands). ProductRecord's TS union only lists 5,
 *   so records are pushed as Record<string, unknown>[] — same cast the
 *   existing seeder already uses for saveObjects.
 */
function mapToProductRecords(raw: BigCatalogRecord[]): Record<string, unknown>[] {
  const groups = new Map<string, BigCatalogRecord[]>();
  for (const rec of raw) {
    const list = groups.get(rec.product_group_id) ?? [];
    list.push(rec);
    groups.set(rec.product_group_id, list);
  }

  const out: Record<string, unknown>[] = [];
  for (const [groupId, variants] of groups) {
    const first = variants[0];
    const groupPrice = first.price;
    const groupSku = `VG-${groupId.replace(/^grp-big-/, 'BIG-')}`;
    const builtVariants = variants.map((v, i) => ({
      color: v.color,
      hex: COLOR_HEX[v.color] ?? '#888888',
      in_stock: v.in_stock,
      stock_count: v.stock,
      image: v.image,
      sku: `${groupSku}-V${i + 1}`,
    }));

    variants.forEach((v, i) => {
      out.push({
        objectID: v.objectID,
        product_group_id: groupId,
        sku: `${groupSku}-V${i + 1}`,
        title: v.title,
        brand: v.brand,
        category: v.category,
        description: v.description,
        color: v.color,
        color_hex: COLOR_HEX[v.color] ?? '#888888',
        variants: builtVariants,
        sizes: v.sizes,
        price: groupPrice,
        in_stock: v.in_stock,
        stock_count: v.stock,
        margin_score: v.margin_score,
        is_pinned: v.is_pinned,
        frequently_bought_with: [],
        image: v.image,
      });
    });
  }
  return out;
}

async function seed() {
  if (!APP_ID || !ADMIN_KEY || APP_ID === 'your_app_id') {
    console.error('❌ Error: NEXT_PUBLIC_ALGOLIA_APP_ID and ALGOLIA_ADMIN_KEY must be set in .env.local');
    process.exit(1);
  }

  const raw = loadCatalog();
  const catalog = mapToProductRecords(raw);
  const groupCount = new Set(raw.map((r) => r.product_group_id)).size;
  console.log(`📖 Loaded ${raw.length} records / ${groupCount} product groups from big-catalog.json`);
  console.log(`🔧 Mapped to ${catalog.length} ProductRecord-shaped objects (group price, variants, color_hex)`);

  console.log(`✨ Connecting to Algolia (App: ${APP_ID}, Index: ${INDEX_NAME})...`);
  const client = algoliasearch(APP_ID, ADMIN_KEY);

  console.log('⚙️ Applying Index Settings (distinct, facets, typoTolerance, customRanking)...');
  await client.setSettings({
    indexName: INDEX_NAME,
    indexSettings: {
      searchableAttributes: ['title', 'brand', 'category', 'color', 'description'],
      attributesForFaceting: [
        'searchable(brand)',
        'searchable(category)',
        'color',
        'sizes',
        'in_stock',
        'price',
      ],
      attributeForDistinct: 'product_group_id',
      distinct: 1,
      typoTolerance: true,
      customRanking: ['desc(is_pinned)', 'desc(in_stock)', 'desc(margin_score)'],
      replicas: [`${INDEX_NAME}_price_asc`, `${INDEX_NAME}_price_desc`],
    },
  });

  console.log('🔀 Configuring Price Sort Replicas...');
  await Promise.all([
    client.setSettings({
      indexName: `${INDEX_NAME}_price_asc`,
      indexSettings: {
        searchableAttributes: ['title', 'brand', 'category', 'color', 'description'],
        attributesForFaceting: [
          'searchable(brand)',
          'searchable(category)',
          'color',
          'sizes',
          'in_stock',
          'price',
        ],
        attributeForDistinct: 'product_group_id',
        distinct: 1,
        ranking: ['asc(price)', 'typo', 'geo', 'words', 'filters', 'proximity', 'attribute', 'exact', 'custom'],
      },
    }),
    client.setSettings({
      indexName: `${INDEX_NAME}_price_desc`,
      indexSettings: {
        searchableAttributes: ['title', 'brand', 'category', 'color', 'description'],
        attributesForFaceting: [
          'searchable(brand)',
          'searchable(category)',
          'color',
          'sizes',
          'in_stock',
          'price',
        ],
        attributeForDistinct: 'product_group_id',
        distinct: 1,
        ranking: ['desc(price)', 'typo', 'geo', 'words', 'filters', 'proximity', 'attribute', 'exact', 'custom'],
      },
    }),
  ]);

  console.log('📖 Saving Synonym Rules...');
  await client.saveSynonyms({
    indexName: INDEX_NAME,
    synonymHit: [
      { objectID: 'syn-kicks', type: 'synonym', synonyms: ['kicks', 'running shoes', 'sneakers'] },
      { objectID: 'syn-nikey', type: 'synonym', synonyms: ['nikey', 'nike'] },
      { objectID: 'syn-shooes', type: 'synonym', synonyms: ['shooes', 'shoes'] },
      { objectID: 'syn-coat', type: 'synonym', synonyms: ['coat', 'jacket', 'outerwear'] },
      { objectID: 'syn-timepiece', type: 'synonym', synonyms: ['timepiece', 'watch'] },
    ],
  });

  if (process.argv.includes('--replace')) {
    console.log('🧹 --replace: clearing existing objects from the index first...');
    await client.clearObjects({ indexName: INDEX_NAME });
  }

  console.log(`📦 Uploading ${catalog.length} products to ${INDEX_NAME}...`);
  await client.saveObjects({
    indexName: INDEX_NAME,
    objects: catalog as unknown as Record<string, unknown>[],
  });

  console.log(`✅ Successfully seeded ${catalog.length} products (${groupCount} groups), settings, and synonyms to "${INDEX_NAME}"!`);
  console.log('ℹ️  Note: the price slider min is $50, so products under $50 stay hidden until that one-line fix (FilterSidebar.tsx min 50 → 0) is done.');
}

seed().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
