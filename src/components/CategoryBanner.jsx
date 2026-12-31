import { useContent } from "../content";
import { USE_BFF } from "../config";

// NR-86: CATEGORY_BANNER content rule for the category listing page.
// Purely additive (no static default existed before this) — renders
// nothing while loading or when no rule matches this category.
// NR-242 exercise: on the BFF path the category page fetches the banner together with its results
// and passes it in as `slot`; on the old path the banner fetches itself through the content SDK.
// Two components, because a hook (useContent) can't be called only sometimes.
export default function CategoryBanner({ category, slot }) {
  return USE_BFF ? <BannerView banner={slot} /> : <SdkCategoryBanner category={category} />;
}

function SdkCategoryBanner({ category }) {
  const { content } = useContent(["CATEGORY_BANNER"], { pageType: "category", category });
  return <BannerView banner={content.CATEGORY_BANNER} />;
}

function BannerView({ banner }) {
  if (!banner || (!banner.imageUrl && !banner.headline)) return null;

  return (
    <div style={{
      margin: "16px 20px 0",
      borderRadius: 10, overflow: "hidden", position: "relative", height: 120,
      background: "#131921",
      backgroundImage: banner.imageUrl ? `url(${banner.imageUrl})` : undefined,
      backgroundSize: "cover", backgroundPosition: "center",
    }}>
      <div style={{
        position: "absolute", inset: 0,
        background: "linear-gradient(90deg, rgba(19,25,33,0.85) 0%, rgba(19,25,33,0.2) 100%)",
        display: "flex", alignItems: "center", padding: "0 24px",
      }}>
        <span style={{
          color: banner.textColor || "#fff", fontFamily: "'Lora', serif",
          fontSize: 22, fontWeight: 700,
        }}>{banner.headline}</span>
      </div>
    </div>
  );
}
