'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { X } from './icons';
import { ProductRecord, ColorVariant } from '@/types/product';

interface QuickViewModalProps {
  product: ProductRecord | null;
  initialVariantIndex?: number;
  onClose: () => void;
  onAddToBag: (product: ProductRecord, variant: ColorVariant, size: string) => void;
  allProducts: ProductRecord[];
}

const FALLBACK_BUNDLES = [
  {
    id: 'bundle-socks',
    title: 'Merino Running Socks',
    price: 24,
    image: 'https://images.unsplash.com/photo-1586350977771-b3b0abd50c82?q=80&w=400&auto=format&fit=crop',
  },
  {
    id: 'bundle-trees',
    title: 'Cedar Shoe Trees',
    price: 38,
    image: 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?q=80&w=400&auto=format&fit=crop',
  },
  {
    id: 'bundle-kit',
    title: 'Leather Care Kit',
    price: 32,
    image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?q=80&w=400&auto=format&fit=crop',
  },
];

export const QuickViewModal: React.FC<QuickViewModalProps> = ({
  product,
  initialVariantIndex = 0,
  onClose,
  onAddToBag,
  allProducts,
}) => {
  const [selectedVariantIndex, setSelectedVariantIndex] = useState(initialVariantIndex);
  const [selectedSize, setSelectedSize] = useState('9');
  const [buttonText, setButtonText] = useState('Add to Bag');
  const [addedBundles, setAddedBundles] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setSelectedVariantIndex(initialVariantIndex);
    setSelectedSize(product?.sizes?.[0] || '9');
    setButtonText('Add to Bag');
    setAddedBundles({});
  }, [product, initialVariantIndex]);

  const bundleItems = useMemo(() => {
    if (!product) return [];

    // 1. Try matching explicit frequently_bought_with IDs from live catalog
    if (product.frequently_bought_with?.length) {
      const explicitMatches = product.frequently_bought_with
        .map((id) => allProducts.find((p) => p.objectID === id))
        .filter((p): p is ProductRecord => Boolean(p));
      if (explicitMatches.length >= 3) {
        return explicitMatches.slice(0, 3).map((p) => ({
          id: p.objectID,
          title: p.title,
          price: p.price,
          image: p.image,
          record: p,
        }));
      }
    }

    // 2. Otherwise pick up to 3 complementary items from different categories/groups
    const complementary = allProducts
      .filter(
        (p) =>
          p.product_group_id !== product.product_group_id &&
          p.in_stock &&
          p.category !== product.category
      )
      .slice(0, 3);

    if (complementary.length >= 3) {
      return complementary.map((p) => ({
        id: p.objectID,
        title: p.title,
        price: p.price,
        image: p.image,
        record: p,
      }));
    }

    // 3. Fallback to curated luxury care essentials
    return FALLBACK_BUNDLES.map((b) => ({ ...b, record: null as ProductRecord | null }));
  }, [product, allProducts]);

  if (!product) return null;

  const currentVariant: ColorVariant =
    product.variants && product.variants[selectedVariantIndex]
      ? product.variants[selectedVariantIndex]
      : {
          color: product.color,
          hex: product.color_hex,
          in_stock: product.in_stock,
          stock_count: product.stock_count,
          image: product.image,
          sku: product.sku,
        };

  const handleMainAdd = () => {
    if (!currentVariant.in_stock || currentVariant.stock_count === 0) return;
    onAddToBag(product, currentVariant, selectedSize);
    setButtonText('Added to Bag!');
    setTimeout(() => setButtonText('Add to Bag'), 2000);
  };

  const handleBundleAdd = (item: (typeof bundleItems)[number]) => {
    if (item.record) {
      const v = item.record.variants?.[0] || {
        color: item.record.color,
        hex: item.record.color_hex,
        in_stock: item.record.in_stock,
        stock_count: item.record.stock_count,
        image: item.record.image,
        sku: item.record.sku,
      };
      onAddToBag(item.record, v, item.record.sizes?.[0] || 'Standard');
    } else {
      onAddToBag(
        {
          ...product,
          objectID: item.id,
          title: item.title,
          price: item.price,
          image: item.image,
        },
        {
          ...currentVariant,
          image: item.image,
          color: 'Standard',
        },
        'Standard'
      );
    }
    setAddedBundles((prev) => ({ ...prev, [item.id]: true }));
    setTimeout(() => {
      setAddedBundles((prev) => ({ ...prev, [item.id]: false }));
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 sm:p-6 select-none">
      {/* Blurred Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/35 backdrop-blur-xs transition-opacity duration-300"
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-[780px] bg-[#FFFFFF] rounded-3xl shadow-2xl overflow-hidden z-10 animate-in zoom-in-95 duration-200">
        {/* Close Button on top right */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 z-20 p-1.5 text-[#14181F] hover:text-[#0F5C4C] transition-colors cursor-pointer"
          aria-label="Close modal"
        >
          <X className="w-5 h-5 stroke-[1.5]" />
        </button>

        {/* Upper Split Layout */}
        <div className="p-8 pb-6 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          {/* Left: Studio Image */}
          <div className="md:col-span-6 aspect-square bg-[#F4F2EE] rounded-2xl p-6 flex items-center justify-center overflow-hidden">
            <img
              src={currentVariant.image}
              alt={`${product.title} - ${currentVariant.color}`}
              className="w-full h-full object-contain"
            />
          </div>

          {/* Right: Product Details */}
          <div className="md:col-span-6 space-y-4">
            {/* Brand Wordmark */}
            <span className="font-playfair text-[13px] tracking-[0.22em] text-[#14181F] uppercase block">
              {product.brand}
            </span>

            {/* Title */}
            <h2 className="text-[22px] font-bold text-[#14181F] leading-tight -mt-1">
              {product.title}
            </h2>

            {/* Description */}
            <p className="text-[13px] text-[#5C626D] leading-relaxed">
              {product.description}
            </p>

            {/* Price */}
            <div className="text-[24px] font-bold text-[#14181F] tracking-tight">
              ${product.price}
            </div>

            {/* Dynamic Stock & SKU Pills */}
            <div className="flex items-center gap-2 pt-0.5 flex-wrap">
              {!currentVariant.in_stock || currentVariant.stock_count === 0 ? (
                <span className="inline-flex px-3 py-1 rounded-md text-[12px] font-medium bg-[#EFECE6] text-[#7A7F87]">
                  Out of Stock
                </span>
              ) : currentVariant.stock_count <= 5 ? (
                <span className="inline-flex px-3 py-1 rounded-md text-[12px] font-medium bg-[#FBECE6] text-[#D96B43]">
                  Low Stock ({currentVariant.stock_count} left)
                </span>
              ) : (
                <span className="inline-flex px-3 py-1 rounded-md text-[12px] font-medium bg-[#E6F2EF] text-[#0F5C4C]">
                  In Stock ({currentVariant.stock_count} left)
                </span>
              )}
              {currentVariant.sku && (
                <span className="inline-flex px-2.5 py-1 rounded-md text-[11px] font-mono text-[#5C626D] bg-[#F4F2EE]">
                  SKU {currentVariant.sku}
                </span>
              )}
            </div>

            {/* Color Swatches */}
            {product.variants && product.variants.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="text-[13px] font-medium text-[#14181F]">
                  Color: <span className="font-normal text-[#5C626D]">{currentVariant.color}</span>
                </div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {product.variants.map((v, idx) => {
                    const isSelected = idx === selectedVariantIndex;
                    return (
                      <button
                        key={`${v.color}-${idx}`}
                        type="button"
                        onClick={() => setSelectedVariantIndex(idx)}
                        title={v.color}
                        className={`w-6 h-6 rounded-full border transition-all cursor-pointer ${
                          isSelected
                            ? 'ring-2 ring-offset-2 ring-[#0F5C4C] scale-105 border-transparent'
                            : 'border-[#D1CCC4] hover:scale-105'
                        }`}
                        style={{ backgroundColor: v.hex }}
                        aria-label={`Select ${v.color}`}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* Size Selector */}
            {product.sizes && product.sizes.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="text-[13px] font-medium text-[#14181F]">Size</div>
                <div className="flex items-center gap-2 flex-wrap">
                  {product.sizes.map((s) => {
                    const isSelected = s === selectedSize;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSelectedSize(s)}
                        className={`min-w-11 px-2.5 h-9 rounded-lg border text-[13px] font-normal transition-all flex items-center justify-center cursor-pointer ${
                          isSelected
                            ? 'bg-[#0F5C4C] text-white border-[#0F5C4C]'
                            : 'bg-white text-[#14181F] border-[#E5E2DC] hover:border-[#14181F]'
                        }`}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Add to Bag Button */}
            <div className="pt-2">
              <button
                onClick={handleMainAdd}
                disabled={!currentVariant.in_stock || currentVariant.stock_count === 0}
                className={`w-full h-11 rounded-xl text-[14px] font-semibold transition-all shadow-sm flex items-center justify-center ${
                  currentVariant.in_stock && currentVariant.stock_count > 0
                    ? 'bg-[#0F5C4C] hover:bg-[#0c473b] text-white cursor-pointer'
                    : 'bg-[#EFECE6] text-[#7A7F87] cursor-not-allowed'
                }`}
              >
                {currentVariant.in_stock && currentVariant.stock_count > 0
                  ? buttonText
                  : 'Out of Stock'}
              </button>
            </div>
          </div>
        </div>

        {/* Lower Recommendations Section: Frequently Bought Together */}
        <div className="px-8 pb-8 pt-4 border-t border-[#E5E2DC]/80 space-y-4 bg-white">
          <h3 className="text-[13px] font-bold text-[#0F5C4C] flex items-center gap-2">
            <span>Frequently Bought Together • Powered by Algolia Recommend</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {bundleItems.map((item) => {
              const isAdded = Boolean(addedBundles[item.id]);
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[#E5E2DC] p-3.5 bg-white shadow-2xs space-y-3"
                >
                  <div className="relative aspect-[4/3] rounded-xl bg-[#F4F2EE] p-3 flex items-center justify-center overflow-hidden">
                    <img
                      src={item.image}
                      alt={item.title}
                      className="w-full h-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => handleBundleAdd(item)}
                      className={`absolute top-2 right-2 px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-all cursor-pointer shadow-2xs ${
                        isAdded
                          ? 'bg-[#0F5C4C] text-white border-[#0F5C4C]'
                          : 'bg-white border-[#E5E2DC] text-[#14181F] hover:bg-[#0F5C4C] hover:text-white hover:border-[#0F5C4C]'
                      }`}
                    >
                      {isAdded ? '✓ Added' : '+ Add'}
                    </button>
                  </div>
                  <div className="text-[12px] font-semibold text-[#14181F] text-center truncate">
                    {item.title} • <span className="font-normal text-[#5C626D]">${item.price}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
