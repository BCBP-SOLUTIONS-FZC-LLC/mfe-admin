// Where the admin screens send the user next, outside this remote: the plan upgrade when no seat is
// free (E1). The shell's router does the move; the screens only ask.
export interface AdminNavigation {
  /** Opens the plan screen of this workspace's billing area. */
  upgrade(): void
  /** Opens the buy-seats dialog with `seats` prefilled (`/billing/seats?buy=<n>`, at least 1). */
  buySeats(seats: number): void
}
