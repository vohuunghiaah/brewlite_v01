import { ProductSize } from '../orders/entities/order-item.entity';

export const SIZE_PRICE_MODIFIERS: Record<ProductSize, number> = {
  [ProductSize.SMALL]: 0,
  [ProductSize.MEDIUM]: 5000,
  [ProductSize.LARGE]: 10000,
};

export const TOPPING_PRICES: Record<string, number> = {
  'Kem cheese': 10000,
  'Trân châu trắng': 8000,
  'Thạch đào': 8000,
  'Sốt caramel': 6000,
  'Thạch sương sáo': 6000,
};
