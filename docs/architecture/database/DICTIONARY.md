# Từ điển dữ liệu PostgreSQL

24 migration · 44 bảng · 4 view · 61 khóa ngoại.

Các cột, ràng buộc và chỉ mục dưới đây được trích từ PostgreSQL sau khi chạy migration. [Sơ đồ đầy đủ](erd.svg) · [Quy tắc nghiệp vụ](MODEL.md).

## Tài khoản

[Sơ đồ quan hệ của nhóm](accounts.svg)

### users

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | integer | Có |
| email | character varying(254) | Có |
| passwordHash | character varying(60) | Có |
| createdAt | timestamp without time zone | Có |
| role | character varying(12) | Có |
| session_version | integer | Có |
| profile_name | character varying(100) | Có |
| profile_phone | character varying(20) | Có |
| profile_revision | integer | Có |

Ràng buộc và chỉ mục

```sql
UQ_users_email UNIQUE (email)
users_pkey PRIMARY KEY (id)
users_profile_revision_check CHECK ((profile_revision >= 0))
users_role_check CHECK (((role)::text = ANY ((ARRAY['CUSTOMER'::character varying, 'STAFF'::character varying, 'ADMIN'::character varying])::text[])))
users_session_version_check CHECK ((session_version >= 0))
CREATE INDEX accounts_by_role ON public.users USING btree (role, id)
```

### account_role_history

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | bigint | Có |
| actor_id | integer | Có |
| subject_id | integer | Có |
| previous_role | character varying(12) | Có |
| role | character varying(12) | Có |
| occurred_at | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
account_role_history_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES users(id)
account_role_history_pkey PRIMARY KEY (id)
account_role_history_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES users(id)
CREATE INDEX role_history_by_subject ON public.account_role_history USING btree (subject_id, id DESC)
```

### admin_profile_changes

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | bigint | Có |
| subject_id | integer | Có |
| actor_id | integer | Có |
| revision | integer | Có |
| name_changed | boolean | Có |
| phone_changed | boolean | Có |
| occurred_at | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
admin_profile_changes_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES users(id)
admin_profile_changes_check CHECK ((name_changed OR phone_changed))
admin_profile_changes_pkey PRIMARY KEY (id)
admin_profile_changes_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES users(id)
admin_profile_changes_subject_id_revision_key UNIQUE (subject_id, revision)
```

### password_reset_requests

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | uuid | Có |
| user_id | integer | Có |
| created_at | timestamp with time zone | Có |
| expires_at | timestamp with time zone | Có |
| consumed_at | timestamp with time zone |  |
| delivered_at | timestamp with time zone |  |
| attempts | integer | Có |
| next_attempt | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
password_reset_requests_pkey PRIMARY KEY (id)
password_reset_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id)
CREATE INDEX password_reset_delivery ON public.password_reset_requests USING btree (next_attempt) WHERE ((consumed_at IS NULL) AND (delivered_at IS NULL) AND (attempts < 5))
CREATE INDEX password_reset_owner ON public.password_reset_requests USING btree (user_id, created_at DESC)
```

### recovery_request_limits

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| bucket | character(64) | Có |
| attempts | integer | Có |
| window_start | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
recovery_request_limits_pkey PRIMARY KEY (bucket)
```

## Thực đơn

[Sơ đồ quan hệ của nhóm](menu.svg)

### products

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | integer | Có |
| name | character varying(150) | Có |
| description | text |  |
| price | numeric(10,2) | Có |
| imageUrl | character varying(500) |  |
| isAvailable | boolean | Có |
| createdAt | timestamp without time zone | Có |
| updatedAt | timestamp without time zone | Có |
| stock | integer | Có |
| version | integer | Có |
| category_id | integer |  |

Ràng buộc và chỉ mục

```sql
product_price_range CHECK (((price >= (0)::numeric) AND (price <= 99999999.99)))
product_stock_version CHECK (((stock >= 0) AND (version >= 1)))
products_category_id_fkey FOREIGN KEY (category_id) REFERENCES product_categories(id)
products_pkey PRIMARY KEY (id)
CREATE INDEX catalog_product_category ON public.products USING btree (category_id)
```

### product_categories

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | integer | Có |
| name | character varying(100) | Có |
| active | boolean | Có |
| revision | integer | Có |

Ràng buộc và chỉ mục

```sql
product_categories_name_check CHECK ((((name)::text = btrim((name)::text)) AND (length((name)::text) > 0) AND (lower(((name)::text COLLATE "vi-x-icu")) <> lower(('Tất cả'::text COLLATE "vi-x-icu")))))
product_categories_pkey PRIMARY KEY (id)
CREATE UNIQUE INDEX category_name_unique ON public.product_categories USING btree (lower((NORMALIZE(name, NFC) COLLATE "vi-x-icu")))
```

### menu_options

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | integer | Có |
| kind | text | Có |
| code | character varying(100) | Có |
| label | character varying(100) | Có |
| price | integer | Có |
| active | boolean | Có |
| revision | integer | Có |

Ràng buộc và chỉ mục

```sql
menu_options_check CHECK (((kind <> 'SIZE'::text) OR ((code)::text = ANY ((ARRAY['SMALL'::character varying, 'MEDIUM'::character varying, 'LARGE'::character varying])::text[]))))
menu_options_kind_check CHECK ((kind = ANY (ARRAY['SIZE'::text, 'TOPPING'::text])))
menu_options_kind_code_key UNIQUE (kind, code)
menu_options_label_check CHECK ((length(btrim((label)::text)) > 0))
menu_options_pkey PRIMARY KEY (id)
menu_options_price_check CHECK (((price >= 0) AND (price <= 999999)))
CREATE UNIQUE INDEX menu_option_labels ON public.menu_options USING btree (kind, lower((NORMALIZE(label, NFC) COLLATE "vi-x-icu")))
```

### catalog_seed_map

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| source_name | text | Có |
| category_id | integer | Có |
| product_id | integer |  |
| initialized | boolean | Có |

Ràng buộc và chỉ mục

```sql
catalog_seed_map_category_id_fkey FOREIGN KEY (category_id) REFERENCES product_categories(id)
catalog_seed_map_pkey PRIMARY KEY (source_name)
catalog_seed_map_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
catalog_seed_map_product_id_key UNIQUE (product_id)
```

### catalog_changes

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | bigint | Có |
| entity | text | Có |
| record_id | integer | Có |
| actor_id | integer |  |
| before_value | jsonb |  |
| after_value | jsonb |  |
| created_at | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
catalog_changes_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES users(id)
catalog_changes_pkey PRIMARY KEY (id)
```

### recipe_versions

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | integer | Có |
| product_id | integer |  |
| size | character varying(6) |  |
| topping | character varying(100) |  |
| version | integer | Có |
| author_id | integer | Có |
| created_at | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
recipe_versions_author_id_fkey FOREIGN KEY (author_id) REFERENCES users(id)
recipe_versions_check CHECK ((((product_id IS NOT NULL) AND (size IS NOT NULL) AND (topping IS NULL)) OR ((product_id IS NULL) AND (size IS NULL) AND (topping IS NOT NULL) AND (btrim((topping)::text) <> ''::text))))
recipe_versions_pkey PRIMARY KEY (id)
recipe_versions_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT
recipe_versions_product_id_size_topping_version_key UNIQUE NULLS NOT DISTINCT (product_id, size, topping, version)
recipe_versions_size_check CHECK (((size)::text = ANY ((ARRAY['SMALL'::character varying, 'MEDIUM'::character varying, 'LARGE'::character varying])::text[])))
recipe_versions_version_check CHECK ((version > 0))
```

### recipe_items

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| recipe_id | integer | Có |
| ingredient_id | integer | Có |
| quantity | numeric(15,3) | Có |

Ràng buộc và chỉ mục

```sql
recipe_items_ingredient_id_fkey FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE RESTRICT
recipe_items_pkey PRIMARY KEY (recipe_id, ingredient_id)
recipe_items_quantity_check CHECK ((quantity > (0)::numeric))
recipe_items_recipe_id_fkey FOREIGN KEY (recipe_id) REFERENCES recipe_versions(id) ON DELETE RESTRICT
CREATE INDEX recipe_items_ingredient ON public.recipe_items USING btree (ingredient_id)
```

## Kho

[Sơ đồ quan hệ của nhóm](inventory.svg)

### ingredients

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | integer | Có |
| name | character varying(120) | Có |
| unit | character varying(5) | Có |
| active | boolean | Có |
| on_hand | numeric(18,3) | Có |
| reserved | numeric(18,3) | Có |
| low_stock | numeric(18,3) | Có |
| unit_cost | numeric(26,6) | Có |
| lot_tracked | boolean | Có |

Ràng buộc và chỉ mục

```sql
ingredients_check CHECK (((on_hand >= reserved) AND (reserved >= (0)::numeric)))
ingredients_check1 CHECK ((((unit)::text <> 'piece'::text) OR ((trunc(on_hand) = on_hand) AND (trunc(reserved) = reserved) AND (trunc(low_stock) = low_stock))))
ingredients_low_stock_check CHECK ((low_stock >= (0)::numeric))
ingredients_name_check CHECK ((btrim((name)::text) <> ''::text))
ingredients_pkey PRIMARY KEY (id)
ingredients_unit_check CHECK (((unit)::text = ANY ((ARRAY['g'::character varying, 'ml'::character varying, 'piece'::character varying])::text[])))
ingredients_unit_cost_check CHECK ((unit_cost >= (0)::numeric))
CREATE UNIQUE INDEX ingredient_name_unique ON public.ingredients USING btree (lower(btrim((name)::text)))
```

### ingredient_changes

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | bigint | Có |
| ingredient_id | integer | Có |
| actor_id | integer | Có |
| before_value | jsonb |  |
| after_value | jsonb | Có |
| created_at | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
ingredient_changes_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES users(id)
ingredient_changes_ingredient_id_fkey FOREIGN KEY (ingredient_id) REFERENCES ingredients(id)
ingredient_changes_pkey PRIMARY KEY (id)
```

### ingredient_lots

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | bigint | Có |
| ingredient_id | integer | Có |
| code | character varying(80) | Có |
| expires_on | date | Có |
| on_hand | numeric(18,3) | Có |
| reserved | numeric(18,3) | Có |

Ràng buộc và chỉ mục

```sql
ingredient_lots_check CHECK (((on_hand >= reserved) AND (reserved >= (0)::numeric)))
ingredient_lots_code_check CHECK ((length(btrim((code)::text)) > 0))
ingredient_lots_ingredient_id_code_key UNIQUE (ingredient_id, code)
ingredient_lots_ingredient_id_fkey FOREIGN KEY (ingredient_id) REFERENCES ingredients(id)
ingredient_lots_ingredient_id_id_key UNIQUE (ingredient_id, id)
ingredient_lots_pkey PRIMARY KEY (id)
CREATE INDEX ingredient_lots_fefo ON public.ingredient_lots USING btree (ingredient_id, expires_on, id) WHERE (on_hand > reserved)
```

### ingredient_movements

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | bigint | Có |
| ingredient_id | integer | Có |
| actor_id | integer | Có |
| request_id | uuid | Có |
| kind | character varying(12) | Có |
| input_unit | character varying(5) | Có |
| input_quantity | numeric(18,3) | Có |
| receipt_cost | numeric(18,2) |  |
| delta | numeric(18,3) | Có |
| balance | numeric(18,3) | Có |
| unit_cost_after | numeric(26,6) | Có |
| reason | character varying(250) | Có |
| created_at | timestamp with time zone | Có |
| order_id | integer |  |
| supplier_id | integer |  |
| supplier_name | character varying(150) |  |
| invoice_reference | character varying(80) |  |
| lot_id | bigint |  |

Ràng buộc và chỉ mục

```sql
ingredient_movements_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES users(id)
ingredient_movements_balance_check CHECK ((balance >= (0)::numeric))
ingredient_movements_check CHECK ((((kind)::text = 'RECEIPT'::text) = (receipt_cost IS NOT NULL)))
ingredient_movements_ingredient_id_actor_id_request_id_key UNIQUE (ingredient_id, actor_id, request_id)
ingredient_movements_ingredient_id_fkey FOREIGN KEY (ingredient_id) REFERENCES ingredients(id)
ingredient_movements_input_quantity_check CHECK ((input_quantity >= (0)::numeric))
ingredient_movements_input_unit_check CHECK (((input_unit)::text = ANY ((ARRAY['g'::character varying, 'kg'::character varying, 'ml'::character varying, 'l'::character varying, 'piece'::character varying])::text[])))
ingredient_movements_kind_check CHECK (((kind)::text = ANY ((ARRAY['RECEIPT'::character varying, 'ISSUE'::character varying, 'WASTE'::character varying, 'COUNT'::character varying])::text[])))
ingredient_movements_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id)
ingredient_movements_pkey PRIMARY KEY (id)
ingredient_movements_reason_check CHECK ((btrim((reason)::text) <> ''::text))
ingredient_movements_receipt_cost_check CHECK ((receipt_cost >= (0)::numeric))
ingredient_movements_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
ingredient_movements_unit_cost_after_check CHECK ((unit_cost_after >= (0)::numeric))
inventory_order_usage UNIQUE (order_id, ingredient_id)
movement_lot_ingredient FOREIGN KEY (ingredient_id, lot_id) REFERENCES ingredient_lots(ingredient_id, id)
receipt_supplier CHECK ((((supplier_id IS NULL) AND (supplier_name IS NULL) AND (invoice_reference IS NULL)) OR ((supplier_id IS NOT NULL) AND (supplier_name IS NOT NULL) AND ((kind)::text = 'RECEIPT'::text))))
CREATE INDEX ingredient_movements_history ON public.ingredient_movements USING btree (ingredient_id, id DESC)
CREATE INDEX receipt_supplier_history ON public.ingredient_movements USING btree (supplier_id, id DESC) WHERE (supplier_id IS NOT NULL)
```

### suppliers

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | integer | Có |
| code | character varying(36) | Có |
| name | character varying(150) | Có |
| contact | character varying(180) | Có |
| active | boolean | Có |
| revision | integer | Có |

Ràng buộc và chỉ mục

```sql
suppliers_code_check CHECK (((code)::text ~ '^[A-Z0-9][A-Z0-9_-]{0,35}$'::text))
suppliers_code_key UNIQUE (code)
suppliers_name_check CHECK ((length(btrim((name)::text)) > 0))
suppliers_pkey PRIMARY KEY (id)
suppliers_revision_check CHECK ((revision >= 0))
```

### supplier_changes

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | bigint | Có |
| supplier_id | integer | Có |
| actor_id | integer | Có |
| previous_value | jsonb |  |
| new_value | jsonb | Có |
| created_at | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
supplier_changes_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES users(id)
supplier_changes_pkey PRIMARY KEY (id)
supplier_changes_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
```

### order_ingredient_reservations

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| order_id | integer | Có |
| ingredient_id | integer | Có |
| quantity | numeric(18,3) | Có |
| state | character varying(12) | Có |
| changed_at | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
order_ingredient_reservations_ingredient_id_fkey FOREIGN KEY (ingredient_id) REFERENCES ingredients(id)
order_ingredient_reservations_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id)
order_ingredient_reservations_pkey PRIMARY KEY (order_id, ingredient_id)
order_ingredient_reservations_quantity_check CHECK ((quantity > (0)::numeric))
order_ingredient_reservations_state_check CHECK (((state)::text = ANY ((ARRAY['HELD'::character varying, 'RELEASED'::character varying, 'CONSUMED'::character varying])::text[])))
```

### order_lot_allocations

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| order_id | integer | Có |
| ingredient_id | integer | Có |
| lot_id | bigint | Có |
| quantity | numeric(18,3) | Có |

Ràng buộc và chỉ mục

```sql
order_lot_allocations_ingredient_id_lot_id_fkey FOREIGN KEY (ingredient_id, lot_id) REFERENCES ingredient_lots(ingredient_id, id)
order_lot_allocations_order_id_ingredient_id_fkey FOREIGN KEY (order_id, ingredient_id) REFERENCES order_ingredient_reservations(order_id, ingredient_id)
order_lot_allocations_pkey PRIMARY KEY (order_id, ingredient_id, lot_id)
order_lot_allocations_quantity_check CHECK ((quantity > (0)::numeric))
```

## Giỏ và checkout

[Sơ đồ quan hệ của nhóm](checkout.svg)

### carts

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| user_id | integer | Có |
| revision | integer | Có |
| last_request | uuid |  |
| last_fingerprint | character(64) |  |
| updated_at | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
carts_pkey PRIMARY KEY (user_id)
carts_revision_check CHECK ((revision >= 0))
carts_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id)
```

### cart_items

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | uuid | Có |
| user_id | integer | Có |
| product_id | integer | Có |
| line_key | text | Có |
| size | character varying(10) | Có |
| toppings | jsonb | Có |
| note | character varying(255) | Có |
| quantity | integer | Có |
| units_added | bigint | Có |
| base_price | numeric(10,2) | Có |
| position | smallint | Có |
| option_price | integer |  |

Ràng buộc và chỉ mục

```sql
cart_items_base_price_check CHECK ((base_price >= (0)::numeric))
cart_items_check CHECK ((units_added >= quantity))
cart_items_pkey PRIMARY KEY (id)
cart_items_position_check CHECK (("position" >= 0))
cart_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT
cart_items_quantity_check CHECK (((quantity >= 1) AND (quantity <= 999)))
cart_items_size_check CHECK (((size)::text = ANY ((ARRAY['SMALL'::character varying, 'MEDIUM'::character varying, 'LARGE'::character varying])::text[])))
cart_items_toppings_check CHECK ((jsonb_typeof(toppings) = 'array'::text))
cart_items_user_id_fkey FOREIGN KEY (user_id) REFERENCES carts(user_id)
cart_items_user_id_line_key_key UNIQUE (user_id, line_key)
CREATE INDEX cart_items_product ON public.cart_items USING btree (product_id)
```

### cart_imports

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| user_id | integer | Có |
| import_id | uuid | Có |

Ràng buộc và chỉ mục

```sql
cart_imports_pkey PRIMARY KEY (user_id, import_id)
cart_imports_user_id_fkey FOREIGN KEY (user_id) REFERENCES carts(user_id)
```

### checkout_sessions

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | bigint | Có |
| user_id | integer | Có |
| session_key | uuid |  |
| fingerprint | character(64) | Có |
| order_id | integer | Có |
| response | jsonb | Có |
| created_at | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
checkout_sessions_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id)
checkout_sessions_order_id_key UNIQUE (order_id)
checkout_sessions_pkey PRIMARY KEY (id)
checkout_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id)
checkout_sessions_user_id_id_key UNIQUE (user_id, id)
checkout_sessions_user_id_session_key_key UNIQUE (user_id, session_key)
CREATE INDEX checkout_fingerprint ON public.checkout_sessions USING btree (user_id, fingerprint, created_at DESC)
```

### order_checkout_keys

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| user_id | integer | Có |
| request_key | uuid | Có |
| session_id | bigint | Có |
| created_at | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
order_checkout_keys_pkey PRIMARY KEY (user_id, request_key)
order_checkout_keys_user_id_session_id_fkey FOREIGN KEY (user_id, session_id) REFERENCES checkout_sessions(user_id, id)
CREATE INDEX checkout_key_rate ON public.order_checkout_keys USING btree (user_id, created_at)
```

### order_cart_lines

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| order_id | integer | Có |
| line_id | uuid | Có |
| units_end | bigint | Có |
| quantity | integer | Có |

Ràng buộc và chỉ mục

```sql
order_cart_lines_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id)
order_cart_lines_pkey PRIMARY KEY (order_id, line_id)
order_cart_lines_quantity_check CHECK ((quantity > 0))
order_cart_lines_units_end_check CHECK ((units_end > 0))
```

## Đơn hàng

[Sơ đồ quan hệ của nhóm](orders.svg)

### orders

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | integer | Có |
| customerName | character varying(100) | Có |
| customerPhone | character varying(20) | Có |
| note | text |  |
| totalAmount | numeric(12,2) | Có |
| status | character varying(20) | Có |
| createdAt | timestamp without time zone | Có |
| userId | integer |  |
| orderCode | character varying(20) |  |
| pickupMethod | character varying(30) | Có |
| tableNumber | character varying(20) |  |
| ingredient_checkout | boolean | Có |
| expires_at | timestamp with time zone |  |
| pickup_code | character varying(10) |  |
| promotion_code | character varying(32) |  |
| discount_amount | numeric(12,2) | Có |
| points_spent | integer | Có |
| point_rate | integer | Có |
| refunded_amount | numeric(12,2) | Có |

Ràng buộc và chỉ mục

```sql
FK_orders_userId_users FOREIGN KEY ("userId") REFERENCES users(id)
order_discount_valid CHECK ((((promotion_code IS NULL) AND (discount_amount = (0)::numeric)) OR ((promotion_code IS NOT NULL) AND (discount_amount > (0)::numeric) AND ("totalAmount" > (0)::numeric))))
order_point_redemption CHECK ((((points_spent = 0) AND (point_rate = 0)) OR ((points_spent > 0) AND (point_rate > 0) AND (promotion_code IS NULL) AND ("totalAmount" > (0)::numeric))))
order_status_domain CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'PAYMENT_FAILED'::character varying, 'PAID'::character varying, 'PREPARING'::character varying, 'READY'::character varying, 'COMPLETED'::character varying, 'CANCELLED'::character varying, 'EXPIRED'::character varying])::text[])))
order_total_range CHECK (((("totalAmount" >= (0)::numeric) AND ("totalAmount" <= 9999999999.99)) AND (refunded_amount <= "totalAmount")))
orders_pkey PRIMARY KEY (id)
orders_point_rate_check CHECK (((point_rate >= 0) AND (point_rate <= 1000000)))
orders_points_spent_check CHECK ((points_spent >= 0))
orders_promotion_code_fkey FOREIGN KEY (promotion_code) REFERENCES promotions(code)
orders_refunded_amount_check CHECK ((refunded_amount >= (0)::numeric))
CREATE INDEX "IDX_orders_userId" ON public.orders USING btree ("userId")
CREATE INDEX checkout_unpaid_user ON public.orders USING btree ("userId", expires_at) WHERE (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'PAYMENT_FAILED'::character varying])::text[])) AND ingredient_checkout)
CREATE INDEX orders_promotion_usage ON public.orders USING btree (promotion_code, "userId") WHERE ((promotion_code IS NOT NULL) AND ((status)::text <> ALL ((ARRAY['EXPIRED'::character varying, 'CANCELLED'::character varying])::text[])))
CREATE INDEX orders_status_cursor ON public.orders USING btree (status, id DESC)
CREATE INDEX orders_unpaid_expiry ON public.orders USING btree (expires_at, id) WHERE (ingredient_checkout AND ((status)::text = ANY ((ARRAY['PENDING'::character varying, 'PAYMENT_FAILED'::character varying])::text[])))
CREATE INDEX store_queue ON public.orders USING btree (id) WHERE ((status)::text = ANY ((ARRAY['PAID'::character varying, 'PREPARING'::character varying, 'READY'::character varying])::text[]))
```

### order_items

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | integer | Có |
| productName | character varying(150) | Có |
| quantity | integer | Có |
| unitPrice | numeric(12,2) | Có |
| subtotal | numeric(12,2) | Có |
| orderId | integer |  |
| productId | integer |  |
| size | character varying(20) | Có |
| toppings | jsonb | Có |
| note | character varying(255) |  |
| recipe_snapshot | jsonb |  |

Ràng buộc và chỉ mục

```sql
order_items_orderId_fkey FOREIGN KEY ("orderId") REFERENCES orders(id) ON DELETE CASCADE
order_items_pkey PRIMARY KEY (id)
order_items_productId_fkey FOREIGN KEY ("productId") REFERENCES products(id) ON DELETE RESTRICT
order_line_amount CHECK (((quantity > 0) AND (("unitPrice" >= (0)::numeric) AND ("unitPrice" <= 9999999999.99)) AND ((subtotal >= (0)::numeric) AND (subtotal <= 9999999999.99)) AND (subtotal = ((quantity)::numeric * "unitPrice"))))
order_line_parent CHECK (("orderId" IS NOT NULL))
order_line_variant CHECK ((((size)::text = ANY ((ARRAY['SMALL'::character varying, 'MEDIUM'::character varying, 'LARGE'::character varying])::text[])) AND (jsonb_typeof(toppings) = 'array'::text)))
CREATE INDEX order_lines_by_order ON public.order_items USING btree ("orderId", id)
CREATE INDEX order_lines_by_product ON public.order_items USING btree ("productId")
```

### order_status_history

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | integer | Có |
| order_id | integer | Có |
| previous_status | character varying(20) |  |
| status | character varying(20) | Có |
| reason | character varying(40) | Có |
| occurred_at | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
order_status_history_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id)
order_status_history_pkey PRIMARY KEY (id)
CREATE INDEX order_history_cursor ON public.order_status_history USING btree (order_id, occurred_at, id)
CREATE INDEX order_history_expired ON public.order_status_history USING btree (occurred_at DESC) WHERE ((status)::text = 'EXPIRED'::text)
CREATE INDEX order_history_timeline ON public.order_status_history USING btree (order_id, id)
```

### store_order_actions

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | bigint | Có |
| order_id | integer | Có |
| actor_id | integer | Có |
| action | character varying(20) | Có |
| request_key | uuid | Có |
| note | character varying(300) |  |
| occurred_at | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
store_order_actions_action_check CHECK (((action)::text = ANY ((ARRAY['ACCEPT'::character varying, 'START'::character varying, 'READY'::character varying, 'HANDOVER'::character varying, 'INCIDENT'::character varying, 'PICKUP_REJECTED'::character varying])::text[])))
store_order_actions_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES users(id)
store_order_actions_actor_id_request_key_key UNIQUE (actor_id, request_key)
store_order_actions_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id)
store_order_actions_pkey PRIMARY KEY (id)
CREATE INDEX store_actions_order ON public.store_order_actions USING btree (order_id, id)
CREATE UNIQUE INDEX store_step_once ON public.store_order_actions USING btree (order_id, action) WHERE ((action)::text = ANY ((ARRAY['ACCEPT'::character varying, 'START'::character varying, 'READY'::character varying, 'HANDOVER'::character varying])::text[]))
```

### customer_order_cancellations

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| order_id | integer | Có |
| actor_id | integer | Có |
| cancelled_at | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
customer_order_cancellations_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES users(id)
customer_order_cancellations_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id)
customer_order_cancellations_pkey PRIMARY KEY (order_id)
```

### admin_order_cancellations

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| order_id | integer | Có |
| actor_id | integer | Có |
| reason | character varying(250) | Có |
| cancelled_at | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
admin_order_cancellations_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES users(id)
admin_order_cancellations_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id)
admin_order_cancellations_pkey PRIMARY KEY (order_id)
admin_order_cancellations_reason_check CHECK ((length(btrim((reason)::text)) > 0))
```

### order_expiry_notices

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| event_id | integer | Có |
| recipient_id | integer | Có |
| read_at | timestamp with time zone |  |

Ràng buộc và chỉ mục

```sql
order_expiry_notices_event_id_fkey FOREIGN KEY (event_id) REFERENCES order_status_history(id)
order_expiry_notices_pkey PRIMARY KEY (event_id)
order_expiry_notices_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES users(id)
CREATE INDEX unread_expiry_notices ON public.order_expiry_notices USING btree (recipient_id, event_id DESC) WHERE (read_at IS NULL)
```

## Thanh toán

[Sơ đồ quan hệ của nhóm](payments.svg)

### payments

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | integer | Có |
| orderId | integer | Có |
| userId | integer | Có |
| amount | numeric(12,2) | Có |
| method | character varying(30) | Có |
| status | character varying(30) | Có |
| idempotencyKey | character varying(128) | Có |
| transactionId | character varying(100) |  |
| merchantReference | character varying(100) |  |
| buzzerCode | character varying(30) |  |
| refundKey | character varying(128) |  |
| payloadHash | character varying(128) |  |
| createdAt | timestamp without time zone | Có |

Ràng buộc và chỉ mục

```sql
FK_payments_orderId FOREIGN KEY ("orderId") REFERENCES orders(id) ON DELETE RESTRICT
FK_payments_userId FOREIGN KEY ("userId") REFERENCES users(id) ON DELETE RESTRICT
UQ_payments_idempotencyKey UNIQUE ("idempotencyKey")
payment_amount_range CHECK (((amount >= 0.01) AND (amount <= 9999999999.99)))
payment_method_domain CHECK (((method)::text = ANY ((ARRAY['MOMO'::character varying, 'VIETQR'::character varying, 'CARD'::character varying])::text[])))
payment_state_domain CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'SUCCESS'::character varying, 'FAILED'::character varying, 'REFUND_PENDING'::character varying, 'REFUNDED'::character varying])::text[])))
payments_pkey PRIMARY KEY (id)
CREATE INDEX "IDX_payments_idempotencyKey" ON public.payments USING btree ("idempotencyKey")
CREATE INDEX "IDX_payments_orderId" ON public.payments USING btree ("orderId")
CREATE INDEX "IDX_payments_userId" ON public.payments USING btree ("userId")
CREATE INDEX payments_merchant_reference ON public.payments USING btree ("merchantReference")
CREATE UNIQUE INDEX payments_new_merchant_reference ON public.payments USING btree ("merchantReference") WHERE (("merchantReference")::text ~ '^BL-REF-[0-9]+-[0-9a-f-]{36}$'::text)
```

### payment_status_history

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | bigint | Có |
| payment_id | integer | Có |
| previous_status | character varying(30) |  |
| status | character varying(30) | Có |
| occurred_at | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
payment_status_history_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES payments(id)
payment_status_history_pkey PRIMARY KEY (id)
CREATE INDEX payment_events_report_time ON public.payment_status_history USING btree (occurred_at, payment_id) WHERE ((status)::text = ANY ((ARRAY['SUCCESS'::character varying, 'REFUND_PENDING'::character varying, 'REFUNDED'::character varying])::text[]))
CREATE INDEX payment_history_attempt ON public.payment_status_history USING btree (payment_id, id)
```

### payment_provider_events

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| provider | character varying(30) | Có |
| event_id | uuid | Có |
| payment_id | integer | Có |
| digest | character(64) | Có |
| outcome | character varying(10) | Có |
| received_at | timestamp with time zone | Có |
| processed_at | timestamp with time zone |  |

Ràng buộc và chỉ mục

```sql
payment_provider_events_outcome_check CHECK (((outcome)::text = ANY ((ARRAY['SUCCESS'::character varying, 'FAILED'::character varying])::text[])))
payment_provider_events_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES payments(id)
payment_provider_events_pkey PRIMARY KEY (provider, event_id)
CREATE INDEX payment_event_attempt ON public.payment_provider_events USING btree (payment_id)
```

### store_refunds

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | bigint | Có |
| payment_id | integer | Có |
| actor_id | integer | Có |
| request_id | uuid | Có |
| reason | character varying(250) | Có |
| amount | numeric(12,2) | Có |
| status | character varying(10) | Có |
| provider_key | uuid | Có |
| refund_reference | text |  |
| created_at | timestamp with time zone | Có |
| resolved_at | timestamp with time zone |  |
| next_check_at | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
store_refunds_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES users(id)
store_refunds_actor_id_request_id_key UNIQUE (actor_id, request_id)
store_refunds_amount_check CHECK ((amount > (0)::numeric))
store_refunds_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES payments(id)
store_refunds_pkey PRIMARY KEY (id)
store_refunds_provider_key_key UNIQUE (provider_key)
store_refunds_reason_check CHECK ((length(btrim((reason)::text)) > 0))
store_refunds_status_check CHECK (((status)::text = ANY ((ARRAY['QUEUED'::character varying, 'CONFIRMED'::character varying, 'DECLINED'::character varying])::text[])))
CREATE UNIQUE INDEX store_refunds_one_active ON public.store_refunds USING btree (payment_id) WHERE ((status)::text = ANY ((ARRAY['QUEUED'::character varying, 'CONFIRMED'::character varying])::text[]))
CREATE INDEX store_refunds_pending ON public.store_refunds USING btree (next_check_at, id) WHERE ((status)::text = 'QUEUED'::text)
```

### mock_gateway_transactions

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | integer | Có |
| merchantReference | character varying(100) | Có |
| transactionId | character varying(100) | Có |
| status | character varying(30) | Có |
| amount | numeric(12,2) | Có |
| method | character varying(30) | Có |
| reason | text |  |
| createdAt | timestamp without time zone | Có |

Ràng buộc và chỉ mục

```sql
mock_gateway_transactions_merchantReference_key UNIQUE ("merchantReference")
mock_gateway_transactions_pkey PRIMARY KEY (id)
```

### mock_gateway_refunds

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | integer | Có |
| merchantReference | character varying(100) | Có |
| refundKey | character varying(128) | Có |
| refundTransactionId | character varying(100) | Có |
| status | character varying(30) | Có |
| amount | numeric(12,2) | Có |
| reason | text |  |
| createdAt | timestamp without time zone | Có |

Ràng buộc và chỉ mục

```sql
mock_gateway_refunds_pkey PRIMARY KEY (id)
mock_gateway_refunds_refundKey_key UNIQUE ("refundKey")
```

## Ưu đãi và vận hành

[Sơ đồ quan hệ của nhóm](benefits.svg)

### promotions

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| code | character varying(32) | Có |
| percent | integer | Có |
| minimum | integer | Có |
| starts_at | timestamp with time zone | Có |
| ends_at | timestamp with time zone | Có |
| quota | integer | Có |
| per_customer | integer | Có |
| created_by | integer | Có |
| created_at | timestamp with time zone | Có |
| retired_at | timestamp with time zone |  |
| retired_by | integer |  |

Ràng buộc và chỉ mục

```sql
promotions_check CHECK ((ends_at > starts_at))
promotions_check1 CHECK (((per_customer >= 1) AND (per_customer <= quota)))
promotions_check2 CHECK (((retired_at IS NULL) = (retired_by IS NULL)))
promotions_code_check CHECK (((code)::text ~ '^[A-Z0-9][A-Z0-9_-]{1,31}$'::text))
promotions_created_by_fkey FOREIGN KEY (created_by) REFERENCES users(id)
promotions_minimum_check CHECK ((minimum >= 0))
promotions_percent_check CHECK (((percent >= 1) AND (percent <= 99)))
promotions_pkey PRIMARY KEY (code)
promotions_quota_check CHECK ((quota > 0))
promotions_retired_by_fkey FOREIGN KEY (retired_by) REFERENCES users(id)
```

### loyalty_wallets

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| user_id | integer | Có |
| balance | bigint | Có |

Ràng buộc và chỉ mục

```sql
loyalty_wallets_pkey PRIMARY KEY (user_id)
loyalty_wallets_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id)
```

### loyalty_entries

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | bigint | Có |
| user_id | integer | Có |
| order_id | integer |  |
| kind | character varying(10) | Có |
| points | integer | Có |
| actor_id | integer |  |
| reason | character varying(250) |  |
| request_id | uuid |  |
| created_at | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
loyalty_entries_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES users(id)
loyalty_entries_actor_id_request_id_key UNIQUE (actor_id, request_id)
loyalty_entries_check CHECK (((((kind)::text = 'ADJUST'::text) AND (actor_id IS NOT NULL) AND (request_id IS NOT NULL) AND (length(btrim((reason)::text)) > 0) AND (reason IS NOT NULL) AND (order_id IS NULL)) OR (((kind)::text <> 'ADJUST'::text) AND (order_id IS NOT NULL) AND (actor_id IS NULL) AND (request_id IS NULL))))
loyalty_entries_check1 CHECK ((((kind)::text = 'ADJUST'::text) OR (((kind)::text = ANY ((ARRAY['EARN'::character varying, 'RETURN'::character varying])::text[])) = (points > 0))))
loyalty_entries_kind_check CHECK (((kind)::text = ANY ((ARRAY['EARN'::character varying, 'REDEEM'::character varying, 'RETURN'::character varying, 'REVERSE'::character varying, 'ADJUST'::character varying])::text[])))
loyalty_entries_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id)
loyalty_entries_order_id_kind_key UNIQUE (order_id, kind)
loyalty_entries_pkey PRIMARY KEY (id)
loyalty_entries_points_check CHECK ((points <> 0))
loyalty_entries_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id)
CREATE INDEX loyalty_account_entries ON public.loyalty_entries USING btree (user_id, id DESC)
```

### loyalty_rates

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | integer | Có |
| rate | integer | Có |
| actor_id | integer | Có |
| created_at | timestamp with time zone | Có |

Ràng buộc và chỉ mục

```sql
loyalty_rates_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES users(id)
loyalty_rates_pkey PRIMARY KEY (id)
loyalty_rates_rate_check CHECK (((rate >= 0) AND (rate <= 1000000)))
```

### migrations

| Cột | Kiểu dữ liệu | Bắt buộc |
|---|---|---|
| id | integer | Có |
| timestamp | bigint | Có |
| name | character varying | Có |

Ràng buộc và chỉ mục

```sql
PK_8c82d7f526340ab734260ea46be PRIMARY KEY (id)
```

## View

- **product_recipe_capacity** · product_id, size, capacity
- **report_item_costs** · id, order_id, product_id, name, quantity, cost
- **report_payment_events** · id, occurred_at, order_id, received, refunded, sales, sale
- **store_audit_events** · source, event_key, action, subject, actor_id, order_id, occurred_at
