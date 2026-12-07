import { DataSourceOptions } from 'typeorm';
import { CreateOrderCatalog1731888000000 } from './migrations/1731888000000-create-order-catalog';
import { AddCustomizationAndNoteToOrderItems1731974400000 } from './migrations/1731974400000-AddCustomizationAndNoteToOrderItems';
import { AddAccountAuthentication1732060800000 } from './migrations/1732060800000-add-account-authentication';
import { AddPaymentsAndStockOcc1732147200000 } from './migrations/1732147200000-add-payments-and-stock-occ';

import { IngredientLedger1796515200000 } from './migrations/1796515200000-ingredient-ledger';

import { RecipeVersions1796515300000 } from './migrations/1796515300000-recipe-versions';

import { ReserveIngredients1796515400000 } from './migrations/1796515400000-reserve-ingredients';

import { AccountCarts1796515500000 } from './migrations/1796515500000-account-carts';

import { OrderCheckouts1796515600000 } from './migrations/1796515600000-order-checkouts';

import { OrderLifecycle1796515700000 } from './migrations/1796515700000-order-lifecycle';

import { PaymentEvents1796515800000 } from './migrations/1796515800000-payment-events';

import { StoreOperations1796515900000 } from './migrations/1796515900000-store-operations';

import { CustomerAccount1796516000000 } from './migrations/1796516000000-customer-account';

import { Promotions1796516100000 } from './migrations/1796516100000-promotions';

import { StoreReports1796516200000 } from './migrations/1796516200000-store-reports';

import { Loyalty1796516300000 } from './migrations/1796516300000-loyalty';

import { StoreRefunds1796516400000 } from './migrations/1796516400000-store-refunds';

import { Suppliers1796516500000 } from './migrations/1796516500000-suppliers';

import { PerishableLots1796516600000 } from './migrations/1796516600000-perishable-lots';

import { ProductCatalog1796516700000 } from './migrations/1796516700000-product-catalog';

import { AccountDirectory1796516800000 } from './migrations/1796516800000-account-directory';

import { MenuOptions1796516900000 } from './migrations/1796516900000-menu-options';

import { StoreAudit1796517000000 } from './migrations/1796517000000-store-audit';

import { DomainIntegrity1796517100000 } from './migrations/1796517100000-domain-integrity';

export const migrations = [
  CreateOrderCatalog1731888000000,
  AddCustomizationAndNoteToOrderItems1731974400000,
  AddAccountAuthentication1732060800000,
  AddPaymentsAndStockOcc1732147200000,
  IngredientLedger1796515200000,
  RecipeVersions1796515300000,
  ReserveIngredients1796515400000,
  AccountCarts1796515500000,
  OrderCheckouts1796515600000,
  OrderLifecycle1796515700000,
  PaymentEvents1796515800000,
  StoreOperations1796515900000,
  CustomerAccount1796516000000,
  Promotions1796516100000,
  StoreReports1796516200000,
  Loyalty1796516300000,
  StoreRefunds1796516400000,
  Suppliers1796516500000,
  PerishableLots1796516600000,
  ProductCatalog1796516700000,
  AccountDirectory1796516800000,
  MenuOptions1796516900000,
  StoreAudit1796517000000,
  DomainIntegrity1796517100000,
];

export function databaseOptions(): DataSourceOptions {
  return {
    type: 'postgres',
    host: process.env.DATABASE_HOST ?? 'localhost',
    port: Number(process.env.DATABASE_PORT ?? 5432),
    username: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
    // Complete pool acquisition within the five-second external readiness budget (NFR-07).
    connectTimeoutMS: 2000,
    synchronize: false,
    migrations,
  };
}
