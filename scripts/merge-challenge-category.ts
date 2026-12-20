import { Prisma, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
class MergeError extends Error {}

try {
  const result = await prisma.$transaction(async tx => {
    const alias = { equals: "retos", mode: "insensitive" as const };
    const rules = await tx.tripDealRule.findMany({ where: { category: alias } });
    // Never discard a saved allocation when a trip has both category keys.
    for (const rule of rules) {
      const existing = await tx.tripDealRule.findUnique({ where: { tripId_category: { tripId: rule.tripId, category: "reto" } } });
      if (existing) throw new MergeError("Hay un viaje con reparto en ambas categorías. No se ha modificado ningún dato; hay que unificar su reparto antes de repetir la operación.");
    }
    const expectedCards = await tx.cardType.count({ where: { category: alias } });
    const expectedSuggestions = await tx.cardSuggestion.count({ where: { category: alias } });
    const cards = await tx.cardType.updateMany({ where: { category: alias }, data: { category: "reto" } });
    const suggestions = await tx.cardSuggestion.updateMany({ where: { category: alias }, data: { category: "reto" } });
    if (cards.count !== expectedCards || suggestions.count !== expectedSuggestions) throw new MergeError("Los datos han cambiado durante la operación. No se ha aplicado la fusión; vuelve a intentarlo.");
    for (const rule of rules) {
      const updated = await tx.tripDealRule.updateMany({ where: { tripId: rule.tripId, category: rule.category, cardsPerPlayer: rule.cardsPerPlayer }, data: { category: "reto" } });
      if (updated.count !== 1) throw new MergeError("Un reparto ha cambiado durante la operación. No se ha aplicado la fusión; vuelve a intentarlo.");
    }
    return { cards: cards.count, suggestions: suggestions.count, rules: rules.length };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 20_000 });
  console.log(`Categoría Retos unificada: ${result.cards} cartas, ${result.suggestions} sugerencias y ${result.rules} reglas de reparto actualizadas.`);
} catch (error) {
  console.error(error instanceof MergeError ? error.message : "No se pudo unificar la categoría. No se ha aplicado ningún cambio.");
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
