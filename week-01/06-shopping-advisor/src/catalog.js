/**
 * Deterministic catalogue logic: lookup, filtering, stock and bundle pricing.
 * Filtering is business logic (exact, testable); recommending and explaining
 * are the model's job. All functions are pure and O(n) in catalogue size.
 */

export const normalizeText = (text) => text.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * RAM is stored as a string ("16GB"). Parse it to a number so comparisons
 * are numeric ("8GB" < "16GB" is FALSE as strings!). Returns null when the
 * product has no RAM (accessories) or the value is unparseable.
 */
export function parseRamGB(ram) {
  if (typeof ram !== "string") return null;
  const match = ram.trim().match(/^(\d+(?:\.\d+)?)\s*GB$/i);
  return match ? Number(match[1]) : null;
}

/** Public shape returned to the model: explicit inStock flag so availability is never inferred. */
export function toProductView(product) {
  const view = {
    name: product.name,
    category: product.category,
    price: product.price,
    stock: product.stock,
    inStock: product.stock > 0,
  };
  const ramGB = parseRamGB(product.ram);
  if (ramGB !== null) view.ramGB = ramGB;
  return view;
}

/**
 * Resolve a product name. Exact (normalised) match wins; otherwise a unique
 * partial match ("macbook" → "MacBook Air") is accepted. Several partial
 * matches are reported as ambiguous rather than guessed.
 */
export function findProduct(products, productName) {
  const query = normalizeText(productName);
  const exact = products.find((p) => normalizeText(p.name) === query);
  if (exact) return { status: "found", product: exact };

  const tokens = query.split(" ");
  const partial = products.filter((p) => {
    const name = normalizeText(p.name);
    return tokens.every((token) => name.includes(token));
  });
  if (partial.length === 1) return { status: "found", product: partial[0] };
  if (partial.length > 1) return { status: "ambiguous", candidates: partial.map((p) => p.name) };
  return { status: "not_found" };
}

export function searchProduct(products, productName) {
  const result = findProduct(products, productName);
  if (result.status === "found") return { found: true, product: toProductView(result.product) };
  if (result.status === "ambiguous") {
    return { found: false, ambiguous: true, query: productName, candidates: result.candidates };
  }
  return {
    found: false,
    query: productName,
    message: "This product is not sold by our store.",
    availableProducts: products.map((p) => p.name),
  };
}

export function checkStock(products, productName) {
  const result = searchProduct(products, productName);
  if (!result.found) return result;
  const { name, stock, inStock } = result.product;
  return { found: true, name, stock, inStock, availability: inStock ? `In stock (${stock} units)` : "Out of stock" };
}

/** Accept "laptops" for "laptop" and similar simple plurals, but only if that category exists. */
function resolveCategory(products, category) {
  const known = new Set(products.map((p) => p.category));
  const key = normalizeText(category);
  if (known.has(key)) return key;
  if (key.endsWith("s") && known.has(key.slice(0, -1))) return key.slice(0, -1);
  if (known.has(`${key}s`)) return `${key}s`;
  return null;
}

/**
 * Filter by category, inclusive max price and minimum RAM. Out-of-stock items
 * are INCLUDED (with inStock=false) so the user can be told they exist but
 * are unavailable; the agent must not present them as purchasable.
 */
export function filterProducts(products, { category, maxPrice, minRamGB } = {}) {
  const resolved = resolveCategory(products, category);
  if (!resolved) {
    return {
      found: false,
      category,
      message: "No such category in our store.",
      availableCategories: [...new Set(products.map((p) => p.category))],
    };
  }

  const matches = products
    .filter((p) => p.category === resolved)
    .filter((p) => maxPrice === undefined || p.price <= maxPrice)
    .filter((p) => {
      if (minRamGB === undefined) return true;
      const ram = parseRamGB(p.ram);
      return ram !== null && ram >= minRamGB; // products without RAM cannot satisfy a RAM requirement
    })
    .sort((a, b) => a.price - b.price)
    .map(toProductView);

  return {
    found: true,
    criteria: { category: resolved, maxPrice: maxPrice ?? null, minRamGB: minRamGB ?? null },
    count: matches.length,
    inStockCount: matches.filter((p) => p.inStock).length,
    products: matches,
  };
}

/**
 * Bonus: price a bundle of products × quantities and check it against an
 * optional budget. Unknown/ambiguous names and insufficient stock are
 * reported explicitly; the total only includes resolvable items.
 */
export function calculateBundle(products, items, budget) {
  const lines = [];
  const problems = [];

  for (const { productName, quantity } of items) {
    const result = findProduct(products, productName);
    if (result.status !== "found") {
      problems.push(
        result.status === "ambiguous"
          ? `"${productName}" is ambiguous: ${result.candidates.join(", ")}`
          : `"${productName}" is not sold by our store`,
      );
      continue;
    }
    const { product } = result;
    if (product.stock < quantity) {
      problems.push(`${product.name}: requested ${quantity}, only ${product.stock} in stock`);
    }
    lines.push({ name: product.name, unitPrice: product.price, quantity, lineTotal: product.price * quantity });
  }

  const total = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const summary = { items: lines, total, problems, purchasableNow: problems.length === 0 };
  if (budget !== undefined) {
    summary.budget = budget;
    summary.withinBudget = total <= budget;
    summary.remainingBudget = budget - total;
  }
  return summary;
}
