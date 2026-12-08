import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PRODUCTS } from "../src/data.js";
import { calculateBundle, checkStock, filterProducts, parseRamGB, searchProduct } from "../src/catalog.js";
import { createStoreTools } from "../src/tools.js";

const names = (result) => result.products.map((p) => p.name);

describe("acceptance behaviour (deterministic parts)", () => {
  it("MacBook Air costs INR 90,000", () => {
    assert.equal(searchProduct(PRODUCTS, "MacBook Air").product.price, 90000);
  });

  it("laptops <= INR 60,000 are Lenovo, ASUS and Dell, with stock disclosed", () => {
    const result = filterProducts(PRODUCTS, { category: "laptop", maxPrice: 60000 });
    assert.deepEqual(names(result), ["Lenovo IdeaPad", "ASUS Vivobook", "Dell Inspiron"]);
    assert.equal(result.products.find((p) => p.name === "Dell Inspiron").inStock, false);
    assert.equal(result.inStockCount, 2);
  });

  it("Dell Inspiron is out of stock", () => {
    assert.deepEqual(checkStock(PRODUCTS, "Dell Inspiron"), {
      found: true,
      name: "Dell Inspiron",
      stock: 0,
      inStock: false,
      availability: "Out of stock",
    });
  });

  it("the only AVAILABLE 16GB laptop within INR 60,000 is the ASUS Vivobook", () => {
    const result = filterProducts(PRODUCTS, { category: "laptop", maxPrice: 60000, minRamGB: 16 });
    assert.deepEqual(names(result), ["ASUS Vivobook", "Dell Inspiron"]);
    assert.deepEqual(result.products.filter((p) => p.inStock).map((p) => p.name), ["ASUS Vivobook"]);
  });

  it("laptop + accessories bundle within INR 60,000 is priced exactly", () => {
    const bundle = calculateBundle(
      PRODUCTS,
      [{ productName: "ASUS Vivobook", quantity: 1 }, { productName: "Logitech Mouse", quantity: 1 }, { productName: "Mechanical Keyboard", quantity: 1 }],
      60000,
    );
    assert.equal(bundle.total, 60000);
    assert.equal(bundle.withinBudget, true); // inclusive
    assert.equal(bundle.remainingBudget, 0);
  });
});

describe("catalogue edge cases", () => {
  it("maxPrice is inclusive", () => {
    assert.ok(names(filterProducts(PRODUCTS, { category: "laptop", maxPrice: 55000 })).includes("ASUS Vivobook"));
    assert.ok(!names(filterProducts(PRODUCTS, { category: "laptop", maxPrice: 54999 })).includes("ASUS Vivobook"));
  });

  it("parses RAM numerically (string comparison would say '8GB' > '16GB')", () => {
    assert.equal("8GB" > "16GB", true);
    assert.equal(parseRamGB("8GB") < parseRamGB("16GB"), true);
    assert.equal(parseRamGB(undefined), null);
    assert.equal(parseRamGB("lots"), null);
  });

  it("products without RAM never satisfy a RAM requirement", () => {
    assert.equal(filterProducts(PRODUCTS, { category: "accessories", minRamGB: 1 }).count, 0);
  });

  it("an unavailable RAM requirement returns an empty list, not an error", () => {
    const result = filterProducts(PRODUCTS, { category: "laptop", minRamGB: 64 });
    assert.equal(result.found, true);
    assert.equal(result.count, 0);
  });

  it("accepts plural categories and rejects unknown ones", () => {
    assert.equal(filterProducts(PRODUCTS, { category: "Laptops" }).count, 4);
    assert.equal(filterProducts(PRODUCTS, { category: "phones" }).found, false);
  });

  it("resolves unique partial names and reports ambiguity", () => {
    assert.equal(searchProduct(PRODUCTS, "macbook").product.name, "MacBook Air");
    const ambiguous = searchProduct(PRODUCTS, "book");
    assert.equal(ambiguous.ambiguous, true);
    assert.deepEqual(ambiguous.candidates, ["ASUS Vivobook", "MacBook Air"]);
  });

  it("reports unknown products with the available list", () => {
    const result = searchProduct(PRODUCTS, "iPhone 15");
    assert.equal(result.found, false);
    assert.equal(result.availableProducts.length, PRODUCTS.length);
  });

  it("bundle flags out-of-stock and unknown items", () => {
    const bundle = calculateBundle(PRODUCTS, [{ productName: "Dell Inspiron", quantity: 1 }, { productName: "Pixel", quantity: 1 }]);
    assert.equal(bundle.purchasableNow, false);
    assert.equal(bundle.problems.length, 2);
    assert.equal(bundle.total, 60000);
    assert.equal("withinBudget" in bundle, false);
  });

  it("bundle multiplies by quantity and detects insufficient stock", () => {
    const bundle = calculateBundle(PRODUCTS, [{ productName: "MacBook Air", quantity: 4 }], 400000);
    assert.equal(bundle.total, 360000);
    assert.match(bundle.problems[0], /only 3 in stock/);
  });
});

describe("store tools", () => {
  const tools = Object.fromEntries(createStoreTools({ products: PRODUCTS }).map((t) => [t.name, t]));

  it("exposes three required tools plus the bonus bundle tool", () => {
    assert.deepEqual(Object.keys(tools), ["search_product", "filter_products", "check_stock", "calculate_bundle"]);
  });

  it("labels output as store data in INR", async () => {
    const out = JSON.parse(await tools.search_product.invoke({ productName: "MacBook Air" }));
    assert.equal(out.source, "store catalogue");
    assert.equal(out.currency, "INR");
  });

  it("defaults bundle quantity to 1", async () => {
    const out = JSON.parse(await tools.calculate_bundle.invoke({ items: [{ productName: "Logitech Mouse" }] }));
    assert.equal(out.total, 1500);
  });

  it("rejects invalid arguments via Zod", async () => {
    await assert.rejects(tools.filter_products.invoke({ category: "laptop", maxPrice: -1 }));
    await assert.rejects(tools.filter_products.invoke({ category: "laptop", minRamGB: 0 }));
    await assert.rejects(tools.filter_products.invoke({ maxPrice: 1000 }));
    await assert.rejects(tools.calculate_bundle.invoke({ items: [] }));
    await assert.rejects(tools.calculate_bundle.invoke({ items: [{ productName: "Mouse", quantity: 1.5 }] }));
  });
});
