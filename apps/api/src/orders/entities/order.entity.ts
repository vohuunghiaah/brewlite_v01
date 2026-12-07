import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';

import { User } from '../../users/entities/user.entity';
import { OrderItem } from './order-item.entity';

export enum OrderStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  PREPARING = 'PREPARING',
  READY = 'READY',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
}

@Entity('orders')
@Index('IDX_orders_userId', ['userId'])
export class Order {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 20, nullable: true })
  orderCode: string | null;

  @Column({ type: 'varchar', length: 30, default: 'AT_COUNTER' })
  pickupMethod: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  tableNumber: string | null;

  @Column({ type: 'integer', nullable: true })
  userId: number | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'userId', foreignKeyConstraintName: 'FK_orders_userId_users' })
  user: User | null;

  @Column({ type: 'varchar', length: 100 })
  customerName: string;

  @Column({ type: 'varchar', length: 20 })
  customerPhone: string;

  @Column({ type: 'text', nullable: true })
  note: string;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
  })
  totalAmount: string;

  @Column({name:'refunded_amount',type:'numeric',precision:12,scale:2,default:0,update:false})
  refundedAmount: string;

  @Column({name:'points_spent',type:'integer',default:0,update:false})
  pointsSpent: number;

  @Column({name:'point_rate',type:'integer',default:0,update:false})
  pointRate: number;

  @Column({name:'promotion_code',type:'varchar',length:32,nullable:true,update:false})
  promotionCode: string | null;

  @Column({name:'discount_amount',type:'numeric',precision:12,scale:2,default:0,update:false})
  discountAmount: string;

  @Column({
    type: 'varchar',
    length: 20,
    default: 'PENDING',
  })
  status: string;

  @Column({name:'ingredient_checkout', type:'boolean', default:false})
  ingredientCheckout: boolean;

  @Column({name:'expires_at',type:'timestamptz', nullable:true, default:()=>'NULL', update:false})
  expiresAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @OneToMany(() => OrderItem, (item) => item.order, {
    cascade: true,
  })
  items: OrderItem[];
}
