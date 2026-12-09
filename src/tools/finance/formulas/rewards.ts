import Decimal from 'decimal.js';

export interface SpendCategoryInput {
  readonly label: string;
  readonly monthlySpend: number;
  readonly pointsPer100: number; // points earned per Rs 100 spent
}

export interface CardRewardsInput {
  readonly categories: readonly SpendCategoryInput[];
  readonly pointValueInr: number; // Rs value per reward point
  readonly annualFee: number; // inclusive of GST
  readonly feeWaiverSpend: number; // annual spend needed to waive fee (0 = no waiver)
  readonly annualMilestoneBonusInr: number; // extra voucher/point value earned in Rs
}

export interface CardCategoryBreakdown {
  readonly label: string;
  readonly annualSpend: number;
  readonly annualPoints: number;
  readonly annualValueInr: number;
  readonly effectiveReturnPercent: number;
}

export interface CardRewardsResult {
  readonly totalAnnualSpend: number;
  readonly totalAnnualPoints: number;
  readonly grossRewardValueInr: number;
  readonly milestoneBonusInr: number;
  readonly feeWaived: boolean;
  readonly effectiveAnnualFee: number;
  readonly netRewardValueInr: number;
  readonly effectiveReturnPercent: number;
  readonly breakdown: readonly CardCategoryBreakdown[];
}

/**
 * Credit Card Reward Value calculator.
 * Computes annual reward points, rupee value, fee waiver eligibility, net benefit and effective return %.
 */
export function calculateCardRewards(input: CardRewardsInput): CardRewardsResult {
  const ptVal = new Decimal(Math.max(0, input.pointValueInr));
  const fee = new Decimal(Math.max(0, input.annualFee));
  const waiverThreshold = new Decimal(Math.max(0, input.feeWaiverSpend));
  const milestone = new Decimal(Math.max(0, input.annualMilestoneBonusInr));

  let totalSpend = new Decimal(0);
  let totalPoints = new Decimal(0);
  const breakdown: CardCategoryBreakdown[] = [];

  for (const cat of input.categories) {
    const annualSpend = new Decimal(Math.max(0, cat.monthlySpend)).times(12);
    const rate = new Decimal(Math.max(0, cat.pointsPer100));
    const points = annualSpend.div(100).times(rate);
    const valueInr = points.times(ptVal);
    const effPct = annualSpend.gt(0) ? valueInr.div(annualSpend).times(100) : new Decimal(0);

    totalSpend = totalSpend.plus(annualSpend);
    totalPoints = totalPoints.plus(points);
    breakdown.push({
      label: cat.label,
      annualSpend: annualSpend.toDecimalPlaces(2).toNumber(),
      annualPoints: points.toDecimalPlaces(0).toNumber(),
      annualValueInr: valueInr.toDecimalPlaces(2).toNumber(),
      effectiveReturnPercent: effPct.toDecimalPlaces(2).toNumber(),
    });
  }

  const grossValue = totalPoints.times(ptVal);
  const feeWaived = waiverThreshold.gt(0) && totalSpend.gte(waiverThreshold);
  const effectiveFee = feeWaived ? new Decimal(0) : fee;
  const netValue = grossValue.plus(milestone).minus(effectiveFee);
  const netReturnPct = totalSpend.gt(0) ? netValue.div(totalSpend).times(100) : new Decimal(0);

  return {
    totalAnnualSpend: totalSpend.toDecimalPlaces(2).toNumber(),
    totalAnnualPoints: totalPoints.toDecimalPlaces(0).toNumber(),
    grossRewardValueInr: grossValue.toDecimalPlaces(2).toNumber(),
    milestoneBonusInr: milestone.toDecimalPlaces(2).toNumber(),
    feeWaived,
    effectiveAnnualFee: effectiveFee.toDecimalPlaces(2).toNumber(),
    netRewardValueInr: netValue.toDecimalPlaces(2).toNumber(),
    effectiveReturnPercent: netReturnPct.toDecimalPlaces(2).toNumber(),
    breakdown,
  };
}
