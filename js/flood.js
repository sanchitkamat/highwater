// The flood is the zone. Heights are the water level over the street, in metres; times in seconds from the start.
export const PLANS = {
  royale: { p: [[45, 32, 1.7], [28, 30, 4.1], [28, 30, 7.3], [26, 28, 10.5], [24, 40, 17]], base: -1.2, hurt: [3, 4, 6, 9, 14] },
  salvage: { p: [[80, 45, 1.7], [60, 45, 4.1], [55, 45, 7.3], [45, 60, 17]], base: -1.2, hurt: [3, 4, 6, 12] },
  tide: { tide: 1, base: .4, amp: 3.4, per: 75, hurt: [3] }, still: { p: [], base: -1.2, hurt: [3] },
};
export function floodAt(plan, t) { const P = PLANS[plan] || PLANS.still; if (P.tide) return { y: P.base + P.amp * (.5 - .5 * Math.cos(Math.max(0, t) / P.per * 6.283)), stage: 0, rising: Math.sin(t / P.per * 6.283) > 0, next: 0, to: P.base + P.amp, hurt: P.hurt[0] }; let y = P.base, s = 0; for (const [wait, rise, to] of P.p) { if (t < wait) return { y, stage: s, rising: false, next: wait - t, to, hurt: P.hurt[Math.max(0, s - 1)] }; t -= wait; if (t < rise) { const k = t / rise; return { y: y + (to - y) * k * k * (3 - 2 * k), stage: s, rising: true, next: rise - t, to, hurt: P.hurt[s] }; } t -= rise; y = to; s++; } return { y, stage: s, rising: false, next: 0, to: y, hurt: P.hurt[P.hurt.length - 1] }; }
