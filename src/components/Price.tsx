import { StyleSheet, Text, type TextStyle } from 'react-native';

import { colors, typography } from '@/src/constants/theme';
import type { AppMoney } from '@/src/types/models';

type PriceProps = {
  money: AppMoney;
  style?: TextStyle;
};

function formatAmount(amount: number, money: AppMoney): string {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: money.currencyCode,
    minimumFractionDigits: money.minorUnit,
    maximumFractionDigits: money.minorUnit,
  }).format(amount);
}

export function Price({ money, style }: PriceProps) {
  const label = money.range && money.range.min !== money.range.max
    ? `${formatAmount(money.range.min, money)} – ${formatAmount(money.range.max, money)}`
    : formatAmount(money.amount, money);

  return <Text style={[styles.price, style]}>{label}</Text>;
}

const styles = StyleSheet.create({
  price: {
    ...typography.h2,
    color: colors.primaryDark,
    fontSize: 18,
    lineHeight: 22,
  },
});
