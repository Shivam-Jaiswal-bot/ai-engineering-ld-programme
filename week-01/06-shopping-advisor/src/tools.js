import { tool } from "langchain";
import { z } from "zod";
import { calculateBundle, checkStock, filterProducts, searchProduct } from "./catalog.js";

const MAX_PRICE = 10_000_000;

const productName = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .describe("Product name as the customer wrote it, e.g. 'MacBook Air' or 'asus vivobook'.");

/**
 * Internal store tools. Names and descriptions are written so the model can
 * tell them apart: exact lookup vs. criteria filtering vs. availability vs.
 * bundle pricing. All return compact JSON with the currency attached.
 */
export function createStoreTools({ products, currency = "INR" }) {
  const json = (payload) => JSON.stringify({ source: "store catalogue", currency, ...payload });

  const searchProductTool = tool(async ({ productName: name }) => json(searchProduct(products, name)), {
    name: "search_product",
    description:
      "Look up ONE specific product in OUR store by name. Returns its store price, RAM, stock and inStock flag, or not-found/ambiguous candidates.",
    schema: z.object({ productName }),
  });

  const filterProductsTool = tool(async (criteria) => json(filterProducts(products, criteria)), {
    name: "filter_products",
    description:
      "Find products in OUR store by category ('laptop' or 'accessories'), optional maximum price (inclusive) and optional minimum RAM in GB. Results include out-of-stock items flagged inStock=false.",
    schema: z.object({
      category: z.string().trim().min(1).max(50).describe("Product category: 'laptop' or 'accessories'."),
      maxPrice: z.number().finite().nonnegative().max(MAX_PRICE).optional().describe("Maximum price in INR, inclusive."),
      minRamGB: z.number().finite().positive().max(1024).optional().describe("Minimum RAM in GB, e.g. 16."),
    }),
  });

  const checkStockTool = tool(async ({ productName: name }) => json(checkStock(products, name)), {
    name: "check_stock",
    description: "Check whether ONE product is currently available in OUR store and how many units are in stock.",
    schema: z.object({ productName }),
  });

  const bundleTool = tool(async ({ items, budget }) => json(calculateBundle(products, items, budget)), {
    name: "calculate_bundle",
    description:
      "Calculate the exact combined store price of several products with quantities and check it against an optional budget. Use this instead of adding prices yourself.",
    schema: z.object({
      items: z
        .array(
          z.object({
            productName,
            quantity: z.number().int().min(1).max(100).default(1).describe("Number of units, default 1."),
          }),
        )
        .min(1)
        .max(20),
      budget: z.number().finite().nonnegative().max(MAX_PRICE).optional().describe("Budget in INR."),
    }),
  });

  return [searchProductTool, filterProductsTool, checkStockTool, bundleTool];
}
