'use client';

import React, { useState, useEffect } from 'react';
import {
  InstantSearch,
  Configure,
  Pagination,
  useHits,
  useInstantSearch,
  useSearchBox,
  useSortBy,
  useClearRefinements,
} from 'react-instantsearch';
import { searchClient, INDEX_NAME } from '@/lib/search-client';
import { Navbar } from '@/components/Navbar';
import { FilterSidebar } from '@/components/FilterSidebar';
import { ProductCard } from '@/components/ProductCard';
import { MerchantDrawer } from '@/components/MerchantDrawer';
import { QuickViewModal } from '@/components/QuickViewModal';
import { ProductRecord, ColorVariant } from '@/types/product';
import { ShoppingBag } from '@/components/icons';

const BAG_STORAGE_KEY = 'varnelo_galleria_bag_v1';

function StorefrontContent() {
  const { items: hits } = useHits<ProductRecord>();
  const { results } = useInstantSearch();
  const { query, refine } = useSearchBox();
  const { refine: clearAllRefinements } = useClearRefinements();
  const [checkoutDone, setCheckoutDone] = useState(false);
  const { currentRefinement: currentSort, options: sortOptions, refine: refineSort } = useSortBy({
    items: [
      { label: 'Sort by: Featured', value: INDEX_NAME },
      { label: 'Price: Low to High', value: `${INDEX_NAME}_price_asc` },
      { label: 'Price: High to Low', value: `${INDEX_NAME}_price_desc` },
    ],
  });

  const [merchantMode, setMerchantMode] = useState(false);
  const [bagItems, setBagItems] = useState<
    Array<{ product: ProductRecord; variant: ColorVariant; size: string }>
  >([]);
  const [bagLoaded, setBagLoaded] = useState(false);
  const [isBagDrawerOpen, setIsBagDrawerOpen] = useState(false);

  // Quick View Modal
  const [quickViewProduct, setQuickViewProduct] = useState<ProductRecord | null>(null);
  const [quickViewVariantIndex, setQuickViewVariantIndex] = useState(0);

  // Load persisted bag from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(BAG_STORAGE_KEY);
      if (saved) {
        setBagItems(JSON.parse(saved));
      }
    } catch {
      // ignore storage errors
    } finally {
      setBagLoaded(true);
    }
  }, []);

  // Save bag changes to localStorage
  useEffect(() => {
    if (!bagLoaded) return;
    try {
      localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(bagItems));
    } catch {
      // ignore storage errors
    }
  }, [bagItems, bagLoaded]);

  // The record Algolia returns is the variant that matched (its `color` field);
  // open the Quick View on that variant, not always variant #0.
  const variantIndexForColor = (p: ProductRecord) => {
    const idx = p.variants?.findIndex((v) => v.color === p.color) ?? -1;
    return idx >= 0 ? idx : 0;
  };

  const handleOpenQuickView = (product: ProductRecord, variantIndex: number = 0) => {
    setQuickViewProduct(product);
    setQuickViewVariantIndex(variantIndex);
  };

  const handleAddToBag = (product: ProductRecord, variant: ColorVariant, size: string) => {
    setBagItems((prev) => [...prev, { product, variant, size }]);
  };

  const handleRemoveFromBag = (idx: number) => {
    setBagItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const totalHits = results?.nbHits ?? hits.length;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#14181F] flex flex-col font-sans">
      {/* Top Navbar connected to useSearchBox & useInstantSearch */}
      <Navbar
        merchantMode={merchantMode}
        onToggleMerchantMode={() => setMerchantMode(!merchantMode)}
        bagCount={bagItems.length}
        onOpenBag={() => setIsBagDrawerOpen(true)}
        onSelectProduct={(p) => handleOpenQuickView(p, variantIndexForColor(p))}
      />

      {/* Main Content Area */}
      <main className="max-w-[1400px] w-full mx-auto px-4 sm:px-8 py-6 flex-1">
        <div className="flex flex-col lg:flex-row gap-8 items-start">
          {/* Left Faceted Sidebar connected to useRefinementList, useRange, useToggleRefinement */}
          <FilterSidebar />

          {/* Right Product Grid Area */}
          <div className="flex-1 w-full">
            {/* Header: Results Count & Live SortBy Dropdown */}
            <div className="flex items-center justify-between pb-5">
              <div className="flex items-center gap-2 text-[14px] text-[#14181F] font-normal">
                <span>
                  {totalHits} Results
                  {query ? (
                    <>
                      {' '}
                      for <span className="font-semibold text-[#0F5C4C]">&ldquo;{query}&rdquo;</span>
                    </>
                  ) : null}
                </span>
                {query && (
                  <button
                    type="button"
                    onClick={() => refine('')}
                    className="text-[12px] text-[#5C626D] hover:text-[#0F5C4C] underline ml-1 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="relative">
                <select
                  value={currentSort}
                  onChange={(e) => refineSort(e.target.value)}
                  aria-label="Sort products"
                  className="appearance-none bg-white border border-[#E5E2DC] hover:border-[#0F5C4C] text-[13px] text-[#14181F] rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:border-[#0F5C4C] cursor-pointer transition-colors"
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-[#5C626D]">
                  ⌄
                </span>
              </div>
            </div>

            {/* 3-Column Product Grid */}
            {hits.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E5E2DC] p-12 text-center space-y-3">
                <p className="text-sm font-semibold text-[#14181F]">No matching products</p>
                <p className="text-xs text-[#5C626D]">
                  Try clearing a filter or searching for another term like &quot;kicks&quot; or &quot;jacket&quot;.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    refine('');
                    clearAllRefinements();
                  }}
                  className="px-4 py-2 rounded-xl bg-[#0F5C4C] text-white text-xs font-semibold hover:bg-[#0c473b] transition-colors cursor-pointer"
                >
                  Clear Search &amp; Filters
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {hits.map((product) => (
                    <ProductCard
                      key={product.objectID}
                      product={product}
                      onQuickView={handleOpenQuickView}
                    />
                  ))}
                </div>

                {/* Pagination Widget */}
                <div className="pt-8 pb-4 flex justify-center">
                  <Pagination
                    showFirst={false}
                    showLast={false}
                    classNames={{
                      root: 'flex items-center justify-center',
                      list: 'flex items-center gap-1.5',
                      item: 'inline-flex',
                      link: 'min-w-9 h-9 px-3 rounded-lg border border-[#E5E2DC] bg-white text-[13px] text-[#14181F] hover:border-[#0F5C4C] hover:text-[#0F5C4C] flex items-center justify-center transition-colors cursor-pointer',
                      selectedItem: '[&>a]:!bg-[#0F5C4C] [&>a]:!text-white [&>a]:!border-[#0F5C4C] font-semibold',
                      disabledItem: 'opacity-40 pointer-events-none',
                    }}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      </main>

      {/* Screen #3: Merchant Mode Drawer */}
      <MerchantDrawer isOpen={merchantMode} onClose={() => setMerchantMode(false)} />

      {/* Screen #4: Quick View Modal */}
      <QuickViewModal
        product={quickViewProduct}
        initialVariantIndex={quickViewVariantIndex}
        onClose={() => setQuickViewProduct(null)}
        onAddToBag={handleAddToBag}
        allProducts={hits}
      />

      {/* Shopping Bag Drawer */}
      {isBagDrawerOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
          <div
            onClick={() => setIsBagDrawerOpen(false)}
            className="fixed inset-0 bg-black/30 backdrop-blur-xs"
          />
          <div className="relative w-full max-w-md bg-white h-full shadow-2xl border-l border-[#E5E2DC] flex flex-col z-10 p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E2DC]">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#0F5C4C]" />
                <h3 className="font-bold text-sm text-[#14181F]">
                  Shopping Bag ({bagItems.length})
                </h3>
              </div>
              <button
                onClick={() => setIsBagDrawerOpen(false)}
                className="text-xs font-medium text-[#5C626D] hover:text-[#14181F] cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {bagItems.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#5C626D]">
                  Your shopping bag is currently empty.
                </div>
              ) : (
                bagItems.map((item, idx) => (
                  <div
                    key={`${item.product.objectID}-${idx}`}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#FAF9F7] border border-[#E5E2DC]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={item.variant.image}
                        alt={item.product.title}
                        className="w-12 h-12 object-contain rounded-lg bg-white p-1 border border-[#E5E2DC] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#14181F] line-clamp-1">
                          {item.product.title}
                        </p>
                        <p className="text-[11px] text-[#5C626D]">
                          {item.variant.color} • Size {item.size}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0 ml-2">
                      <span className="text-xs font-bold text-[#14181F]">
                        ${item.product.price}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveFromBag(idx)}
                        className="text-xs text-[#7A7F87] hover:text-[#D96B43] cursor-pointer"
                        aria-label="Remove item"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {bagItems.length > 0 && (
              <div className="pt-4 border-t border-[#E5E2DC] space-y-3">
                <div className="flex justify-between items-center text-sm font-bold text-[#14181F]">
                  <span>Total</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setBagItems([])}
                      className="text-xs font-normal text-[#5C626D] hover:text-[#D96B43] underline cursor-pointer"
                    >
                      Clear Bag
                    </button>
                    <span>
                      ${bagItems.reduce((acc, curr) => acc + curr.product.price, 0)}
                    </span>
                  </div>
                </div>
                {checkoutDone ? (
                  <div className="w-full py-3 rounded-xl bg-[#E6F2EF] text-[#0F5C4C] text-xs font-semibold text-center">
                    ✓ Order placed! Thank you for shopping at Varnelo Galleria.
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutDone(true);
                      setTimeout(() => {
                        setBagItems([]);
                        setCheckoutDone(false);
                        setIsBagDrawerOpen(false);
                      }, 2000);
                    }}
                    className="w-full h-11 rounded-xl bg-[#0F5C4C] text-white text-xs font-bold uppercase tracking-wider hover:bg-[#0c473b] transition-all cursor-pointer"
                  >
                    Proceed to Checkout
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function StorefrontPage() {
  return (
    <InstantSearch searchClient={searchClient} indexName={INDEX_NAME}>
      <Configure distinct={1} hitsPerPage={24} />
      <StorefrontContent />
    </InstantSearch>
  );
}
