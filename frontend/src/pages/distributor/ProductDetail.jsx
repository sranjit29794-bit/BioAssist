import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, Info } from "lucide-react";
import { Card } from "@/components/kit/Card";
import ErrorState from "@/components/kit/ErrorState";
import ManualList from "@/components/distributor/products/ManualList";
import ProductHero from "@/components/distributor/products/ProductHero";
import SpecsTable from "@/components/distributor/products/SpecsTable";
import { getProduct } from "@/api/products";
import { unwrapError } from "@/api/client";

export default function ProductDetail() {
  const { productId } = useParams({ from: "/_authed/app/products/$productId" });
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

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
            search: { q: `Tell me about the ${product.name} and what it suits.` },
          })
        }
      />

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
            The AI assistant cites these documents, page by page.
          </p>
          <div className="mt-2">
            <ManualList manuals={product.manuals} />
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {[
          { label: "Throughput", value: `${product.tests_per_hour} / hour` },
          {
            label: "Sample capacity",
            value: product.sample_capacity ? `${product.sample_capacity} positions` : "Not applicable",
          },
          { label: "In the range since", value: new Date(product.launch_date).getFullYear() },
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