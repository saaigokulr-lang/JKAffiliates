"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";

type StoreFiltersProps = {
  showSearch?: boolean;
  showRange?: boolean;
  compact?: boolean;
  hideButton?: boolean;
  centered?: boolean;
};

export default function StoreFilters({ showSearch = true, showRange = true, compact = false, hideButton = false, centered = false }: StoreFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const defaultMinPrice = '1';
  const defaultMaxPrice = '25000';
  const maxPriceLimit = 25000;

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") || defaultMaxPrice);
  const [minPrice, setMinPrice] = useState(searchParams.get("minPrice") || defaultMinPrice);

  const updateFilters = (nextSearch: string, nextMinPrice: string, nextMaxPrice: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (nextSearch) params.set("search", nextSearch);
    else params.delete("search");

    params.set("minPrice", nextMinPrice);
    params.set("maxPrice", nextMaxPrice);
    router.replace("/?" + params.toString(), { scroll: false });
  };

  const applyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    updateFilters(search, minPrice, maxPrice);
  };

  const clearFilters = () => {
    setSearch("");
    setMinPrice(defaultMinPrice);
    setMaxPrice(defaultMaxPrice);
    const params = new URLSearchParams(searchParams.toString());
    params.delete("search");
    params.delete("minPrice");
    params.delete("maxPrice");
    const queryString = params.toString();
    router.replace(queryString ? "/?" + queryString : "/", { scroll: false });
  };

  const handleMinPriceChange = (value: string) => {
    const nextValue = Math.min(Number(value), Number(maxPrice) - 1).toString();
    setMinPrice(nextValue);
    updateFilters(search, nextValue, maxPrice);
  };

  const handleMaxPriceChange = (value: string) => {
    const nextValue = Math.max(Number(value), Number(minPrice) + 1).toString();
    setMaxPrice(nextValue);
    updateFilters(search, minPrice, nextValue);
  };

  const wrapperClass = compact ? 'w-full md:w-[240px]' : 'w-full md:w-auto';
  const alignmentClass = centered ? 'mx-auto' : '';
  const showSubmitButton = !compact && !hideButton;

  return (
    <form onSubmit={applyFilters} className={`mb-8 flex flex-col gap-4 items-end ${wrapperClass} ${alignmentClass}`}>
      {showSearch && (
        <div className="w-full">
          <label htmlFor="store-search" className="sr-only">Search Store</label>
          <div className="search-orb-container search-orb-navbar">
            <div className="gooey-background-layer">
              <div className="blob blob-1"></div>
              <div className="blob blob-2"></div>
              <div className="blob blob-3"></div>
              <div className="blob-bridge"></div>
            </div>

            <div className="input-overlay">
              <div className="search-icon-wrapper">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="search-icon"
                >
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
              </div>
              <input
                id="store-search"
                type="text"
                className="modern-input"
                placeholder="Explore the digital void..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <div className="focus-indicator"></div>
            </div>

            <svg className="gooey-svg-filter" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <filter id="enhanced-goo">
                  <feGaussianBlur
                    in="SourceGraphic"
                    stdDeviation="12"
                    result="blur"
                  ></feGaussianBlur>
                  <feColorMatrix
                    in="blur"
                    mode="matrix"
                    values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -10"
                    result="goo"
                  ></feColorMatrix>
                  <feComposite in="SourceGraphic" in2="goo" operator="atop"></feComposite>
                </filter>
              </defs>
            </svg>
          </div>
        </div>
      )}

      {showRange && (
        <div className="w-full md:w-[320px]">
          <div className="card-conteiner">
            <div className="card-content">
              <div className="card-title">Price <span>Range</span></div>
              <div className="values">
                <div>₹<span>{minPrice}</span></div> -
                <div>₹<span>{maxPrice}</span></div>
              </div>
              <small className="current-range">
                Current Range:
                <div>₹<span>{maxPrice}</span></div>
              </small>
              <div data-range="#third" data-value-1="#second" data-value-0="#first" className="slider">
                <label className="label-min-value">1</label>
                <label className="label-max-value">25 000</label>
              </div>
              <div className="rangeslider">
                <input
                  className="min input-ranges"
                  name="range_1"
                  type="range"
                  min="1"
                  max={maxPriceLimit}
                  value={minPrice}
                  onChange={(e) => handleMinPriceChange(e.target.value)}
                />
                <input
                  className="max input-ranges"
                  name="range_1"
                  type="range"
                  min="1"
                  max={maxPriceLimit}
                  value={maxPrice}
                  onChange={(e) => handleMaxPriceChange(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {showSubmitButton && (
        <div className="w-full md:w-auto h-12">
          <button
            type="button"
            onClick={clearFilters}
            className="w-full md:w-auto h-full px-6 bg-gray-100 hover:bg-gray-200 text-gray-800 font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors shadow-sm active:scale-95"
          >
            Remove Filter
          </button>
        </div>
      )}
    </form>
  );
}