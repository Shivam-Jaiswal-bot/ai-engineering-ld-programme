import { createArrayMemory } from "./array.js";
import { createMapMemory } from "./map.js";
import { createStatelessMemory } from "./stateless.js";

const FACTORIES = { stateless: createStatelessMemory, array: createArrayMemory, map: createMapMemory };

export function createMemory(mode = "map") {
  const factory = FACTORIES[mode];
  if (!factory) throw new Error(`Unknown memory mode: ${mode}`);
  return factory();
}
