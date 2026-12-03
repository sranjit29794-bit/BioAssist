import { http, USE_MOCK } from "./client";
import { randomDelay } from "@/mocks";
import { mockProducts, persistMockData } from "@/mocks/data";

/** GET /products?q=&category=&status= -> { items, total } */
export async function listProducts({ q = "", category = "", status } = {}) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const query = q.trim().toLowerCase();
    const items = mockProducts.filter((product) => {
      const matchesQuery =
        !query ||
        `${product.name} ${product.sku} ${product.category} ${product.summary}`
          .toLowerCase()
          .includes(query);
      const matchesCategory = !category || product.category === category;
      const matchesStatus = !status || product.status === status;
      return matchesQuery && matchesCategory && matchesStatus;
    });
    return { items, total: items.length };
  }
  const { data } = await http.get("/products", { params: { q, category, status } });
  return data;
}

/** GET /products/categories -> { items } */
export async function listCategories() {
  if (USE_MOCK) {
    const items = [...new Set(mockProducts.map((product) => product.category))];
    return { items };
  }
  const { data } = await http.get("/products/categories");
  return data;
}

/** GET /products/{id} */
export async function getProduct(id) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    return mockProducts.find((product) => product.id === id) ?? null;
  }
  const { data } = await http.get(`/products/${id}`);
  return data;
}

const truncate = (text = "", max = 110) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/** POST /products */
export async function createProduct({ name, sku, category, description, specs = [] }) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const product = {
      id: `prd_${Date.now()}`,
      sku,
      name,
      category,
      status: "active",
      summary: truncate(description),
      description,
      specs: specs.filter((row) => row.label.trim() && row.value.trim()),
      manuals: [],
      tests_per_hour: 0,
      sample_capacity: 0,
      launch_date: new Date().toISOString(),
    };
    mockProducts.unshift(product);
    persistMockData.products();
    return product;
  }
  const { data } = await http.post("/products", { name, sku, category, description, specs });
  return data;
}

/** PATCH /products/{id} */
export async function updateProduct(id, patch) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const product = mockProducts.find((item) => item.id === id);
    if (!product) throw new Error("Product not found");
    if (patch.description) product.summary = truncate(patch.description);
    if (patch.specs) patch.specs = patch.specs.filter((row) => row.label.trim() && row.value.trim());
    Object.assign(product, patch);
    persistMockData.products();
    return { ...product };
  }
  const { data } = await http.patch(`/products/${id}`, patch);
  return data;
}

/** DELETE /products/{id} */
export async function deleteProduct(id) {
  if (USE_MOCK) {
    await randomDelay(300, 600);
    const index = mockProducts.findIndex((item) => item.id === id);
    if (index >= 0) {
      mockProducts.splice(index, 1);
      persistMockData.products();
    }
    return { detail: "Product deleted." };
  }
  const { data } = await http.delete(`/products/${id}`);
  return data;
}