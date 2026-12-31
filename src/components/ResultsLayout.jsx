import { useState, useCallback } from "react";
import FacetSidebar from "../components/FacetSidebar";
import { ProductCard, ProductModal } from "../components/ProductComponents";
import { Badge } from "../components/ProductComponents";
import { sortResults, PAGE_SIZE, fetchClick, getSessionId, SORTS_IN_BROWSER } from "../api";

export default function ResultsLayout({
  title,
  subtitle,
  results,
  total,
  tookMs,
  loading,
  error,
  sort,
  brand,
  minPrice,
  maxPrice,
  page,
  mode,
  onFilterChange,
  onPageChange,
  chatResults,
  askAnswer,
  rewrittenQuery,
  originalQuery,
  facets,
  category,
  query,
  recoveredQuery,
  appliedFilters,
  autoFiltersRelaxed,
  onRemoveAutoFilters,
}) {
  const [selectedProduct, setSelectedProduct] = useState(null);
  const sessionId = getSessionId();
  const handleProductClick = useCallback((hit, position) => {
    fetchClick({ sessionId, query, productId: hit.productId, productTitle: hit.title, position });
    setSelectedProduct(hit);
  }, [sessionId, query]);
  const totalPages = Math.ceil(total / PAGE_SIZE);
  // BFF path: results arrive already sorted by search-api (NR-247).
  const sorted = SORTS_IN_BROWSER ? sortResults(results, sort) : results;
  // Match % is relative to the top score on this page, not an absolute scale —
  // keyword (BM25), vector (cosine), and hybrid (RRF) scores all live on very
  // different ranges, so a fixed formula can't work across all three.
  const maxScore = Math.max(0, ...results.map((h) => h.score || 0));

  return (
    <div style={{ display: "flex", minHeight: "calc(100vh - 56px)" }}>
      <FacetSidebar
        sort={sort}
        brand={brand}
        minPrice={minPrice}
        maxPrice={maxPrice}
        category={category}
        onFilterChange={onFilterChange}
        facets={facets}
      />

      <main style={{ flex: 1, padding: "16px 20px", minWidth: 0 }}>
        {/* Title bar */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          marginBottom: 16,
        }}>
          <div>
            <div style={{
              fontFamily: "'Lora', serif", fontSize: 20, fontWeight: 700, color: "#131921",
            }}>{title}</div>
            {subtitle && (
              <div style={{ fontSize: 13, color: "#555", marginTop: 2 }}>
                {loading ? "Searching..." : (
                  <>
                    <span style={{ fontWeight: 700, color: "#0f1111" }}>{total.toLocaleString()}</span> results
                    {tookMs && <span style={{ color: "#999", marginLeft: 8 }}>({tookMs}ms)</span>}
                  </>
                )}
              </div>
            )}
          </div>
          {mode && (
            <Badge color="#131921" textColor="#ff9900">{mode}</Badge>
          )}
        </div>

        {/* Query Rewrite Banner */}
        {rewrittenQuery && (
          <div style={{
            background: "linear-gradient(135deg, #0f3460 0%, #16213e 100%)",
            border: "1px solid rgba(100,160,255,0.3)",
            borderRadius: 8,
            padding: "10px 16px",
            marginBottom: 12,
            fontSize: 13,
          }}>
            <div style={{ color: "#64a0ff", fontWeight: 700, marginBottom: 4 }}>
              🤖 AI Query Rewrite — powered by Ollama (gemma3)
            </div>
            <div style={{ color: "#aaa" }}>
              <span style={{ color: "#fff" }}>Original:</span> "{originalQuery}"
            </div>
            <div style={{ color: "#aaa", marginTop: 2 }}>
              <span style={{ color: "#64a0ff" }}>Rewritten:</span> <span style={{ color: "#e0e0e0" }}>{rewrittenQuery}</span>
            </div>
          </div>
        )}
        {/* Zero-Result Recovery Banner (NR-59) — distinct from the rewrite
            banner above: "{query}" itself found nothing, this is a fallback
            retry with a different query, not an upfront expansion of it. */}
        {recoveredQuery && (
          <div style={{
            background: "linear-gradient(135deg, #0f3460 0%, #16213e 100%)",
            border: "1px solid rgba(100,160,255,0.3)",
            borderRadius: 8,
            padding: "10px 16px",
            marginBottom: 12,
            fontSize: 13,
          }}>
            <div style={{ color: "#64a0ff", fontWeight: 700 }}>
              🤖 No results for "{query}" — showing results for "{recoveredQuery}" instead
            </div>
          </div>
        )}
        {/* Filters understood from the query text (NR-209) — NexaRank's
            FILTER_EXTRACTION turned "under $100" etc. into real filters. */}
        {appliedFilters && (
          <div style={{
            display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8,
            background: "rgba(255,153,0,0.08)", border: "1px solid rgba(255,153,0,0.3)",
            borderRadius: 8, padding: "8px 14px", marginBottom: 12, fontSize: 13,
          }}>
            <span style={{ color: "#aaa" }}>Filtered from your search:</span>
            {describeFilters(appliedFilters).map(label => (
              <span key={label} style={{
                background: "#ff9900", color: "#131921", borderRadius: 12,
                padding: "2px 10px", fontWeight: 700,
              }}>{label}</span>
            ))}
            <button onClick={onRemoveAutoFilters} style={{
              marginLeft: "auto", background: "none", border: "1px solid #555",
              color: "#ccc", borderRadius: 12, padding: "2px 10px", cursor: "pointer", fontSize: 12,
            }}>✕ Remove</button>
          </div>
        )}
        {autoFiltersRelaxed && (
          <div style={{ color: "#aaa", fontSize: 13, marginBottom: 12 }}>
            Nothing matched the price/rating/brand in your search, so showing all results.
          </div>
        )}
        {/* AI Answer box */}
        {askAnswer && (
          <div style={{
            background: "linear-gradient(135deg, #131921 0%, #1e2a35 100%)",
            border: "1px solid rgba(255,153,0,0.3)",
            borderLeft: "4px solid #ff9900",
            borderRadius: 8, padding: "20px 24px", marginBottom: 20,
            animation: "fadeIn 0.3s ease",
          }}>
            <div style={{
              fontSize: 11, color: "#ff9900", fontFamily: "'DM Mono', monospace",
              letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 10,
            }}>
              ✦ AI Answer
            </div>
            <div style={{
              fontSize: 14, color: "#e0e0e0", lineHeight: 1.8,
              fontFamily: "'Lora', serif", whiteSpace: "pre-wrap",
            }}>
              {askAnswer}
            </div>
            <div style={{ fontSize: 11, color: "#555", marginTop: 10, fontFamily: "'DM Mono', monospace" }}>
              Based on {results.length} products · gemma3:1b · local
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <div style={{
            background: "#fff3cd", border: "1px solid #ffc107", borderRadius: 8,
            padding: 16, marginBottom: 20, color: "#856404", fontSize: 13,
          }}>
            ⚠ {error}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
            <div style={{
              width: 36, height: 36, border: "3px solid #f0f0f0",
              borderTop: "3px solid #ff9900", borderRadius: "50%",
              animation: "spin 0.7s linear infinite",
            }} />
          </div>
        )}

        {/* No results */}
        {!loading && results.length === 0 && (
          <div style={{ textAlign: "center", padding: 60, color: "#888" }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>🔍</div>
            <div style={{ fontFamily: "'Lora', serif", fontSize: 18, color: "#333" }}>
              No results found
            </div>
            <div style={{ fontSize: 13, marginTop: 8 }}>
              Try different filters or a broader search term.
            </div>
          </div>
        )}

        {/* Product grid */}
        {!loading && sorted.length > 0 && (
          <div
            className="product-grid"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
              gap: 16,
            }}
          >
            {sorted.map((hit, i) => (
              <ProductCard
                key={hit.productId || i}
                hit={hit}
                rank={i + 1}
                sort={sort}
                maxScore={maxScore}
                onClick={(hit) => handleProductClick(hit, i + 1)}
              />
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && !loading && (
          <div style={{
            display: "flex", justifyContent: "center", alignItems: "center",
            gap: 8, marginTop: 32, paddingBottom: 32,
          }}>
            <button
              disabled={page === 0}
              onClick={() => onPageChange(page - 1)}
              style={{
                background: page === 0 ? "#f5f5f5" : "#fff",
                border: "1px solid #ddd", borderRadius: 4,
                padding: "8px 16px", cursor: page === 0 ? "not-allowed" : "pointer",
                fontSize: 13, color: page === 0 ? "#aaa" : "#333",
                fontFamily: "'DM Mono', monospace",
              }}
            >← Prev</button>

            {Array.from({ length: Math.min(7, totalPages) }, (_, i) => {
              const p = Math.max(0, Math.min(page - 3, totalPages - 7)) + i;
              return (
                <button
                  key={p}
                  onClick={() => onPageChange(p)}
                  style={{
                    background: p === page ? "#131921" : "#fff",
                    border: "1px solid #ddd", borderRadius: 4,
                    padding: "8px 14px", cursor: "pointer",
                    fontSize: 13, color: p === page ? "#ff9900" : "#333",
                    fontWeight: p === page ? 700 : 400,
                    fontFamily: "'DM Mono', monospace",
                  }}
                >{p + 1}</button>
              );
            })}

            <button
              disabled={page >= totalPages - 1}
              onClick={() => onPageChange(page + 1)}
              style={{
                background: page >= totalPages - 1 ? "#f5f5f5" : "#fff",
                border: "1px solid #ddd", borderRadius: 4,
                padding: "8px 16px",
                cursor: page >= totalPages - 1 ? "not-allowed" : "pointer",
                fontSize: 13, color: page >= totalPages - 1 ? "#aaa" : "#333",
                fontFamily: "'DM Mono', monospace",
              }}
            >Next →</button>
          </div>
        )}
      </main>

      {selectedProduct && (
        <ProductModal hit={selectedProduct} onClose={() => setSelectedProduct(null)} />
      )}
    </div>
  );
}

// NR-209: chip labels for search-api's appliedFilters map.
// NR-242: the BFF sends ready-made chips ([{field, label, value}]) instead.
function describeFilters(f) {
  if (Array.isArray(f)) return f.map((chip) => chip.label);
  const labels = [];
  if (f.minPrice != null && f.maxPrice != null) labels.push(`$${f.minPrice}–$${f.maxPrice}`);
  else if (f.maxPrice != null) labels.push(`Under $${f.maxPrice}`);
  else if (f.minPrice != null) labels.push(`Over $${f.minPrice}`);
  if (f.minRating != null) labels.push(`${f.minRating}★ & up`);
  if (f.brand) labels.push(f.brand);
  return labels;
}
