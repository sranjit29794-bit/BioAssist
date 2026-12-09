import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, Film, Info } from "lucide-react";
import { Card } from "@/components/kit/Card";
import ErrorState from "@/components/kit/ErrorState";
import ManualList from "@/components/distributor/products/ManualList";
import ProductHero from "@/components/distributor/products/ProductHero";
import SpecsTable from "@/components/distributor/products/SpecsTable";
import { fetchProtectedMediaUrl, getProduct } from "@/api/products";
import { unwrapError } from "@/api/client";

export default function ProductDetail() {
  const { productId } = useParams({ from: "/_authed/app/products/$productId" });
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [videoSrc, setVideoSrc] = useState("");
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoError, setVideoError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getProduct(productId)
      .then((result) => {
        if (!active) return;
        setProduct(result);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [productId, reloadKey]);

  useEffect(() => {
    let active = true;
    let objectUrl = "";

    const rawUrl = product?.video?.playback_url;
    if (!rawUrl) {
      setVideoSrc("");
      setVideoLoading(false);
      setVideoError("");
      return undefined;
    }

    setVideoLoading(true);
    setVideoError("");
    fetchProtectedMediaUrl(rawUrl)
      .then((resolved) => {
        if (!active) {
          if (resolved.startsWith("blob:")) URL.revokeObjectURL(resolved);
          return;
        }
        if (resolved.startsWith("blob:")) objectUrl = resolved;
        setVideoSrc(resolved);
        setVideoLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setVideoError(unwrapError(err));
        setVideoLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [product?.video?.playback_url]);

  if (error) {
    return <ErrorState message={unwrapError(error)} onRetry={() => setReloadKey((key) => key + 1)} />;
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-32 animate-pulse rounded-lg bg-slate-200/50" />
        <div className="h-[240px] animate-pulse rounded-2xl bg-slate-200/40" />
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="h-64 animate-pulse rounded-2xl bg-slate-200/40" />
          <div className="h-64 animate-pulse rounded-2xl bg-slate-200/40" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="rounded-2xl border border-slate-200/70 bg-white py-12 text-center shadow-card">
        <p className="font-heading text-[16px] font-semibold text-ink">Product not found</p>
        <p className="mt-1 text-[12.5px] text-ink/50">It may have been retired from the catalogue.</p>
        <Link to="/app/products" className="mt-4 inline-block text-[12.5px] font-medium text-brand hover:underline">
          Back to products
        </Link>
      </div>
    );
  }

  return (
    <>
      <Link
        to="/app/products"
        className="mb-4 inline-flex items-center gap-1.5 text-[12px] font-medium text-ink/45 transition-colors hover:text-brand"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        All products
      </Link>

      <ProductHero
        product={product}
        onAsk={() =>
          navigate({
            to: "/app/chat",
            search: {
              product_id: product.id,
              q: `Tell me about the ${product.name} and what it suits.`,
            },
          })
        }
      />

      {(product.model_number || product.manufacturer) && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {product.model_number && (
            <Card className="p-4">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/40">Model number</p>
              <p className="mt-1 font-mono text-[15px] font-semibold text-ink">{product.model_number}</p>
            </Card>
          )}
          {product.manufacturer && (
            <Card className="p-4">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/40">Manufacturer</p>
              <p className="mt-1 text-[15px] font-semibold text-ink">{product.manufacturer}</p>
            </Card>
          )}
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Info className="size-4 text-brand" aria-hidden="true" />
            <h2 className="font-heading text-[14px] font-semibold tracking-tight text-ink">Specifications</h2>
          </div>
          <div className="mt-2">
            <SpecsTable specs={product.specs} />
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <BookOpen className="size-4 text-brand" aria-hidden="true" />
            <h2 className="font-heading text-[14px] font-semibold tracking-tight text-ink">Manuals</h2>
          </div>
          <p className="mt-1 text-[11.5px] text-ink/40">
            The AI assistant cites active documents below, page by page.
          </p>
          <div className="mt-2">
            <ManualList manuals={product.manuals} />
          </div>
        </Card>
      </div>

      {/* Instructional Product Video (read-only playback) */}
      <Card className="mt-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Film className="size-4 text-brand" aria-hidden="true" />
            <h2 className="font-heading text-[14px] font-semibold tracking-tight text-ink">
              Instructional video
            </h2>
          </div>
          {product.video && (
            <span className="font-mono text-[10.5px] text-ink/45">
              {product.video.original_filename}
            </span>
          )}
        </div>

        {!product.video ? (
          <p className="mt-3 rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-[12px] text-ink/45">
            No instructional video has been uploaded for this product yet.
          </p>
        ) : videoLoading ? (
          <div className="mt-3 aspect-video w-full animate-pulse rounded-xl bg-slate-200/60" />
        ) : videoError ? (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50/60 px-4 py-5 text-[12px] text-danger">
            Could not load video: {videoError}
          </div>
        ) : (
          <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-black">
            <video
              controls
              playsInline
              preload="metadata"
              src={videoSrc}
              className="aspect-video w-full max-h-[460px]"
              onError={() => setVideoError("Video playback failed. Please try refreshing the page.")}
            >
              Your browser does not support embedded instructional video playback.
            </video>
          </div>
        )}
      </Card>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {[
          { label: "Throughput", value: `${product.tests_per_hour} / hour` },
          {
            label: "Sample capacity",
            value: product.sample_capacity ? `${product.sample_capacity} positions` : "Not applicable",
          },
          {
            label: "In the range since",
            value: product.launch_date ? new Date(product.launch_date).getFullYear() : "Active",
          },
        ].map((stat) => (
          <Card key={stat.label} className="p-4">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink/40">{stat.label}</p>
            <p className="mt-1 font-mono text-[18px] font-semibold tabular text-ink">{stat.value}</p>
          </Card>
        ))}
      </div>
    </>
  );
}
