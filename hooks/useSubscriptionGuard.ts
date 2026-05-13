/**
 * useSubscriptionGuard — no-op.
 *
 * Plus is a soft gate in Still Good. Free users can use the app;
 * Plus features show the paywall inline via PlusBadge, tab intercepts,
 * and the Settings upgrade card.
 *
 * Kept as a stub so existing call sites don't break.
 */
export function useSubscriptionGuard() {
  // No-op: soft gate model — free users are not force-redirected to paywall
}
