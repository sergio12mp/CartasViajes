import { expect, it } from "vitest";
import { getCategoryPresentation, normalizeCardCategory } from "./card-categories";
import { suggestionSchema, cardTypeSchema } from "./validation";
import { CARD_CATALOG } from "../../prisma/card-catalog";
import { PACK_CARDS } from "../../prisma/card-packs";

it.each(["reto", "retos", "Retos", " RETO "])("normalizes the challenge alias %s", category => {
  expect(normalizeCardCategory(category)).toBe("reto");
  expect(getCategoryPresentation(category)).toEqual({ label: "Retos", emoji: "🎯" });
  expect(suggestionSchema.parse({ name: "Prueba", description: "Una propuesta", category, rarity: "COMMON", comment: "", creditName: "" }).category).toBe("reto");
  expect(cardTypeSchema.parse({ id: "prueba", name: "Prueba", description: "Una propuesta", kind: "ATTACK", category, rarity: "COMMON", sortOrder: 0 }).category).toBe("reto");
});
it("preserves other categories", () => {
  expect(normalizeCardCategory("reto-especial")).toBe("reto-especial");
  expect(normalizeCardCategory("Naturaleza")).toBe("Naturaleza");
});
it("keeps all seeded challenge cards in the canonical category", () => {
  const cards = [...CARD_CATALOG, ...PACK_CARDS];
  expect(cards.some(card => card.category === "reto")).toBe(true);
  expect(cards.some(card => card.category === "retos")).toBe(false);
});
