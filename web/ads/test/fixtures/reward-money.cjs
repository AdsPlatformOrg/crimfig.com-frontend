/** What the server answers for the reward money page. */
const row = (label, before, after, unit = 'usd') => ({ label, before, after, unit });
const pot = (key, name, left, more = {}) => ({ pot: key, name, totalCents: left, promisedCents: 0, keptForSafetyCents: 0, leftCents: left, daysLeft: null, targetCents: 5000, fullAtCents: 5000, refillsPaused: false, ...more });
const rewardMoney = (more = {}) => ({
  pots: [
    pot('promotional_ad_reserve', 'Bonus ads', 2000, { totalCents: 4750, promisedCents: 2750, daysLeft: 12 }),
    pot('rewards_fund_available', 'Points', 10000, { totalCents: 20000, keptForSafetyCents: 10000, fullAtCents: 20000, refillsPaused: true }),
    pot('cfig_conversion_reserve', '$cfig', 2000, { fullAtCents: 2000, refillsPaused: true }), pot('platform_operating_reserve', 'General reserve', 40000, { fullAtCents: 10000 }),
  ],
  sharePercent: 25, allRefillsPaused: false, owedCents: 0, limits: { dailyCents: null, monthlyCents: 9000 }, waiting: { people: 0, costCents: 0 }, compareWithRealMoney: false,
  can: { ask: true, approve: true, pause: true }, changes: [], moves: [], pauses: [], ...more,
});
const request = (more = {}) => ({
  id: '00000000-0000-4000-8000-000000000222', change: { type: 'add_money', pot: 'promotional_ad_reserve', amountCents: 1000 }, reason: 'No reason given', status: 'pending', askedBy: 'asker@example.test',
  askedAt: '2027-01-02T09:00:00Z', endsAt: '2027-01-09T09:00:00Z', decidedBy: null, decidedAt: null, decisionReason: null, askedImpact: [row('Bonus ads: left to give', 2000, 3000)], impact: [row('Bonus ads: left to give', 2000, 3000)],
  numbers: 'a'.repeat(64), numbersChanged: false, problem: null, approvedImpact: null, askerHasRewards: false, own: false, canApprove: true, ...more,
});
module.exports = { rewardMoney, request, row };
