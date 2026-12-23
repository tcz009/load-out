/** Truck Tetris stars are best-run milestones, not cumulative rewards. */
export function tetrisMilestoneStars(itemsPlaced: number): number {
  return itemsPlaced >= 20 ? 3 : itemsPlaced >= 10 ? 2 : itemsPlaced >= 5 ? 1 : 0;
}
