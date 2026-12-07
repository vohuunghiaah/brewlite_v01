import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, EntityManager, IsNull, Not, QueryFailedError } from 'typeorm';

import { Order } from './entities/order.entity';
import { OrderItem, ProductSize } from './entities/order-item.entity';
import { Product } from '../products/entities/product.entity';

import { sandboxEnabled } from '../payments/payment-provider';
import { submitCheckout } from './order-checkout';
import { pricePoints } from '../cart/loyalty-pricing';
import { pricePromotion } from '../cart/promotion-pricing';
import { normalizeCartLine } from '../cart/cart.service';
import { CreateOrderDto } from './dto/create-order.dto';


@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,

    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,

    private readonly dataSource: DataSource,
  ) {}

  // Lấy danh sách đơn hàng
  async findAll(userId: number) {
    const orders = await this.orderRepository.find({
      where: { userId },
      relations: {
        items: {
          product: true,
        },
      },
      order: {
        createdAt: 'DESC',
      },
    });
    const entries:{order_id:number; earned:number}[] = orders.length ? await this.dataSource.query(
      "SELECT order_id,sum(points)::int AS earned FROM loyalty_entries WHERE user_id=$1 AND kind IN ('EARN','REVERSE') GROUP BY order_id",[userId]) : [];
    const earned = new Map(entries.map(entry=>[entry.order_id,entry.earned]));
    return orders.map(order => Object.assign(order, {
      loyaltyPointsAwarded: earned.get(order.id) ?? 0,
    }));
  }

  // Lấy chi tiết đơn hàng
  async findOne(id: number, userId: number) {
    const order = await this.orderRepository.findOne({
      where: { id, userId },
      relations: {
        items: {
          product: true,
        },
      },
    });

    if (!order) {
      const hasOwner = await this.orderRepository.existsBy({
        id,
        userId: Not(IsNull()),
      });
      if (hasOwner) {
        throw new ForbiddenException();
      }
      throw new NotFoundException(
        `Không tìm thấy đơn hàng ID ${id}`,
      );
    }

    if (order.ingredientCheckout || ['PAID','PREPARING','READY'].includes(order.status)) {
      const [window] = await this.dataSource.query(`SELECT expires_at AS "expiresAt", statement_timestamp() AS "serverTime",
        status, CASE WHEN status IN ('PAID','PREPARING','READY') THEN pickup_code END AS "pickupCode",
        (status IN ('PENDING','PAYMENT_FAILED') AND expires_at > statement_timestamp()) AS payable
        FROM orders WHERE id=$1 AND "userId"=$2`, [id, userId]);
      if (!window) throw new NotFoundException();
      return Object.assign(order, window, { paymentMode: sandboxEnabled() ? 'sandbox' : 'disabled' });
    }
    return Object.assign(order, { paymentMode: sandboxEnabled() ? 'sandbox' : 'disabled' });
  }

  // Tạo đơn hàng (UC-04 PENDING Order Creation with User Ownership)
  async resumeCheckout(key:string,userId:number) {
    const [row] = await this.dataSource.query(`SELECT s.order_id AS id,o.status,o.expires_at AS "expiresAt",o."totalAmount",o.promotion_code AS "promotionCode",o.discount_amount AS "discountAmount",
      s.response->'items' AS items, statement_timestamp() AS "serverTime",
      (o.status IN ('PENDING','PAYMENT_FAILED') AND o.expires_at>clock_timestamp()) AS payable
      FROM order_checkout_keys k JOIN checkout_sessions s ON s.id=k.session_id AND s.user_id=k.user_id
      JOIN orders o ON o.id=s.order_id WHERE k.user_id=$1 AND k.request_key=$2`,[userId,key]);
    if (!row) throw new NotFoundException('Chưa có đơn đã ghi nhận cho lần checkout này.');
    return { ...row, paymentMode: sandboxEnabled() ? 'sandbox' : 'disabled' };
  }

  async create(createOrderDto: CreateOrderDto, userId: number, key?:string) {
    return this.dataSource.transaction(tx => {
      const create=()=>this.createWithinTransaction(tx,createOrderDto,userId);
      return key ? submitCheckout(tx,userId,key,createOrderDto,create) : create();
    }).catch((error: unknown) => {
      if (error instanceof QueryFailedError && ['BL001','BL002','BL005'].includes(error.driverError.code)) {
        throw new ConflictException(error.driverError.message);
      }
      throw error;
    });
  }

  private async createWithinTransaction(manager:EntityManager,createOrderDto:CreateOrderDto,userId:number) {
    await manager.query('SELECT pg_advisory_xact_lock_shared(17965169,1)');
    const prices: {code:string;kind:string;price:number}[] = await manager.query('SELECT kind,code,price FROM menu_options WHERE active');
    const sizePrices = new Map(prices.filter(o=>o.kind==='SIZE').map(o=>[o.code,o.price]));
    const toppingPrices = new Map(prices.filter(o=>o.kind==='TOPPING').map(o=>[o.code,o.price]));
    if (createOrderDto.cartRevision !== undefined) {
      const [cart] = await manager.query('SELECT revision FROM carts WHERE user_id=$1 FOR UPDATE',[userId]);
      if (!cart || cart.revision !== createOrderDto.cartRevision) throw new ConflictException('Giỏ hàng đã thay đổi. Hãy tải lại giỏ.');
      const saved: {line_key:string;quantity:number;base_price:string;price:string;surcharge:number|null;saved_surcharge:number|null}[] = await manager.query(
        'SELECT c.line_key,c.quantity,c.base_price,p.price,c.option_price AS saved_surcharge,menu_surcharge(c.size,c.toppings) AS surcharge FROM cart_items c JOIN products p ON p.id=c.product_id WHERE c.user_id=$1 ORDER BY p.id FOR SHARE OF p',[userId]);
      const remaining = new Map(saved.map(row => [row.line_key,row]));
      for (const line of createOrderDto.items) {
        const {key} = normalizeCartLine({productId:line.productId,size:line.size ?? ProductSize.SMALL,
          toppings:line.toppings ?? [],note:line.note ?? '',quantity:line.quantity});
        const row = remaining.get(key);
        if (!row || row.quantity !== line.quantity || row.price !== row.base_price || row.surcharge===null || row.surcharge!==row.saved_surcharge) {
          throw new ConflictException('Nội dung hoặc giá trong giỏ đã đổi. Hãy cập nhật giỏ trước khi thanh toán.');
        }
        remaining.delete(key);
      }
      if (remaining.size) throw new ConflictException('Đơn phải khớp các dòng trong giỏ đã chọn.');
    }
    const orderItems: OrderItem[] = [];
    const quantityByVariant = new Map<string, number>();
    let totalCents = 0;

    for (const item of createOrderDto.items) {
      const product = await manager
        .getRepository(Product)
        .findOne({
          where: {
            id: item.productId,
          },
        });

      if (!product) {
        throw new NotFoundException(
          `Không tìm thấy sản phẩm ID ${item.productId}`,
        );
      }

      if (!product.isAvailable) {
        throw new BadRequestException(
          `Sản phẩm ${product.name} hiện không có sẵn`,
        );
      }

      const variant = JSON.stringify([product.id,item.size ?? ProductSize.SMALL,[...(item.toppings ?? [])].sort()]);
      const requested = (quantityByVariant.get(variant) ?? 0) + item.quantity;
      if (requested > product.recipeCapacity) {
        throw new BadRequestException(`Sản phẩm ${product.name} không đủ tồn kho`);
      }
      quantityByVariant.set(variant, requested);

      // Xác thực và tính phụ thu kích cỡ (Size)
      const size = item.size ?? ProductSize.SMALL;
      if (!Object.values(ProductSize).includes(size)) {
        throw new BadRequestException(
          `Kích cỡ '${size}' không hợp lệ. Cho phép: SMALL, MEDIUM, LARGE`,
        );
      }
      const sizeModifier = sizePrices.get(size);
      if (sizeModifier===undefined) throw new BadRequestException('Size đã ngừng bán.');

      // Xác thực và tính phụ thu topping
      const toppings = Array.isArray(item.toppings) ? item.toppings : [];
      const uniqueToppings = new Set(toppings);
      if (uniqueToppings.size !== toppings.length) {
        throw new BadRequestException(
          'Danh sách topping không được chứa các phần tử trùng lặp',
        );
      }

      let toppingsTotal = 0;
      for (const top of toppings) {
        const price = toppingPrices.get(top);
        if (price === undefined) {
          throw new BadRequestException(
            `Topping '${top}' không hợp lệ hoặc không có trong thực đơn`,
          );
        }
        toppingsTotal += price;
      }

      const basePrice = Number(product.price);
      if (!Number.isFinite(basePrice) || basePrice < 0) {
        throw new BadRequestException(
          'Giá sản phẩm không hợp lệ',
        );
      }

      // Đơn giá được tính toán độc lập tại Backend (không phụ thuộc giá client)
      const unitCents = Math.round(basePrice * 100) + (sizeModifier + toppingsTotal) * 100;
      const subtotalCents = unitCents * item.quantity;
      totalCents += subtotalCents;
      if (!Number.isSafeInteger(totalCents) || totalCents > 999999999999) {
        throw new BadRequestException('Tổng tiền đơn vượt giới hạn cho phép.');
      }

      const orderItem = manager
        .getRepository(OrderItem)
        .create({
          productName: product.name,
          size,
          toppings,
          note: item.note?.trim() || null,
          quantity: item.quantity,
          unitPrice: (unitCents/100).toFixed(2),
          subtotal: (subtotalCents/100).toFixed(2),
          product,
        });

      orderItems.push(orderItem);
    }

    const { promotion, reward } = createOrderDto;
    if (reward && (promotion || createOrderDto.cartRevision === undefined)) throw new BadRequestException('Đổi điểm cần giỏ hàng đã lưu và không kết hợp với mã ưu đãi.');
    if (reward) await manager.query('SELECT pg_advisory_xact_lock_shared(17965163,1)');
    const redemption = reward ? await pricePoints(manager,userId,reward.points,totalCents) : null;
    if (redemption && redemption.netCents!==reward!.netCents) throw new ConflictException('Tỷ lệ đổi điểm hoặc giá đã thay đổi. Hãy xác nhận lại.');
    if (promotion && createOrderDto.cartRevision === undefined) throw new BadRequestException('Mã ưu đãi cần giỏ hàng đã lưu.');
    const quote = promotion ? await pricePromotion(manager,promotion.code,userId,totalCents,true) : null;
    if (quote && quote.netCents !== promotion!.netCents) throw new ConflictException('Giá thanh toán đã đổi. Hãy áp dụng lại mã.');

    const order = manager
      .getRepository(Order)
      .create({
        userId,
        customerName: createOrderDto.customerName,
        customerPhone: createOrderDto.customerPhone,
        note: createOrderDto.note,
        totalAmount: ((redemption?.netCents ?? quote?.netCents ?? totalCents)/100).toFixed(2),
        pointsSpent: redemption?.points ?? 0,
        pointRate: redemption?.rate ?? 0,
        promotionCode: quote?.code ?? null,
        discountAmount: ((quote?.discountCents ?? 0)/100).toFixed(2),
        status: 'PENDING',
        ingredientCheckout: true,
        items: orderItems,
      });

    const saved = await manager.getRepository(Order).save(order);
    if (createOrderDto.cartRevision !== undefined) {
      await manager.query(`INSERT INTO order_cart_lines(order_id,line_id,units_end,quantity)
        SELECT $1,id,units_added,quantity FROM cart_items WHERE user_id=$2`,[saved.id,userId]);
    }
    return saved;
  }
}
