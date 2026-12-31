import { useState, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import { fetchSearch, CATEGORY_MAP, SORTS_IN_BROWSER, USE_BFF } from "../api";
import ResultsLayout from "../components/ResultsLayout";
import CategoryBanner from "../components/CategoryBanner";

export default function CategoryPage({ mode, onResultsChange }) {
  const { categoryLabel } = useParams();
  const decodedLabel = decodeURIComponent(categoryLabel);

  const catInfo = CATEGORY_MAP.find(c => c.label === decodedLabel) || {
    label: decodedLabel, display: decodedLabel, emoji: "📦",
  };

  const [results, setResults] = useState([]);
  const [total, setTotal] = useState(0);
  const [tookMs, setTookMs] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sort, setSort] = useState("relevant");
  const [brand, setBrand] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [page, setPage] = useState(0);
  // BFF path (exercise): the banner arrives with the first results request, not separately.
  const [bannerSlot, setBannerSlot] = useState(null);

  const doSearch = useCallback(async (opts = {}) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchSearch({
        q: "*",
        mode,
        page: opts.page ?? page,
        category: decodedLabel,
        brand: opts.brand ?? brand,
        minPrice: opts.minPrice ?? minPrice,
        maxPrice: opts.maxPrice ?? maxPrice,
        sort: opts.sort ?? sort, // ignored on the direct path (the browser sorts)
        // Ask for the banner only when the category changes, not on every filter or page click.
        content: USE_BFF && opts.withBanner
          ? { zones: ["CATEGORY_BANNER"], page: { pageType: "category", category: decodedLabel } }
          : undefined,
      });
      if (USE_BFF && opts.withBanner) setBannerSlot(data.content?.CATEGORY_BANNER ?? null);
      setTotal(data.total ?? 0);
      setTookMs(data.tookMs ?? null);
      setResults(data.hits ?? []);
      onResultsChange?.(data.hits ?? [], decodedLabel);
    } catch (e) {
      setError(e.message.includes("fetch") ? "Cannot connect to search API." : e.message);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [decodedLabel, mode, page, brand, minPrice, maxPrice, onResultsChange, sort]);

  useEffect(() => {
    setPage(0);
    setBrand("");
    setMinPrice("");
    setMaxPrice("");
    setBannerSlot(null);
    doSearch({ page: 0, brand: "", minPrice: "", maxPrice: "", withBanner: true });
  }, [decodedLabel, mode]);

  const handleFilterChange = (key, value) => {
    if (key === "sort") {
      setSort(value);
      if (!SORTS_IN_BROWSER) { setPage(0); doSearch({ sort: value, page: 0 }); }
      return;
    }
    if (key === "brand") { setBrand(value); doSearch({ brand: value, page: 0 }); }
    if (key === "minPrice") { setMinPrice(value); doSearch({ minPrice: value, page: 0 }); }
    if (key === "maxPrice") { setMaxPrice(value); doSearch({ maxPrice: value, page: 0 }); }
    setPage(0);
  };

  const handlePageChange = (p) => {
    setPage(p);
    doSearch({ page: p });
    window.scrollTo(0, 0);
  };

  return (
    <>
      <CategoryBanner category={decodedLabel} slot={bannerSlot} />
      <ResultsLayout
        title={`${catInfo.emoji} ${catInfo.display}`}
        subtitle
        results={results}
        total={total}
        tookMs={tookMs}
        loading={loading}
        error={error}
        sort={sort}
        brand={brand}
        minPrice={minPrice}
        maxPrice={maxPrice}
        page={page}
        mode={mode}
        onFilterChange={handleFilterChange}
        onPageChange={handlePageChange}
      />
    </>
  );
}
