import { useEffect, useState } from "react";
import { Package } from "lucide-react";
import EmptyState from "@/components/kit/EmptyState";
import ErrorState from "@/components/kit/ErrorState";
import SearchInput from "@/components/kit/SearchInput";
import PageHeader from "@/components/layout/PageHeader";
import ProductCard from "@/components/distributor/products/ProductCard";
import { listCategories, listProducts } from "@/api/products";
import { unwrapError } from "@/api/client";
import { cn } from "@/lib/utils";

export default function Products() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    listCategories()
      .then((result) => setCategories(result.items))
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const timer = setTimeout(() => {
      listProducts({ q: query, category })
        .then((result) => {
          if (!active) return;
          setProducts(result.items);
          setLoading(false);
        })
        .catch((err) => {
          if (!active) return;
          setError(err);
          setLoading(false);
        });
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, category, reloadKey]);

  return (
    <>
      <PageHeader
        eyebrow="Catalogue"
        title="Products"
        icon={Package}
        description="Written for distributors meeting the Biorad Medisys range for the first time: what each instrument is for, who it suits, and the manuals that back every answer."
      />

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by name, SKU or category…"
          className="w-full lg:max-w-sm"
        />
        <div className="flex flex-wrap gap-1.5">
          {["", ...categories].map((item) => {
            const active = category === item;
            return (
              <button
                key={item || "all"}
                type="button"
                onClick={() => setCategory(item)}
                className={cn(
                  "h-8 rounded-full border px-3 text-[12px] font-medium transition-colors",
                  active
                    ? "border-transparent bg-signature-primary text-white shadow-sm"
                    : "border-slate-200 bg-white text-ink/55 hover:border-brand/30 hover:text-brand"
                )}
              >
                {item || "All products"}
              </button>
            );
          })}
        </div>
      </div>

      {error ? (
        <ErrorState message={unwrapError(error)} onRetry={() => setReloadKey((key) => key + 1)} />
      ) : loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <div key={item} className="h-[190px] animate-pulse rounded-2xl bg-slate-200/40" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/70 bg-white py-10 shadow-card">
          <EmptyState
            variant="search"
            title="No products match that search"
            description="Try a different SKU, a broader category, or clear the search to see the full catalogue."
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </>
  );
}