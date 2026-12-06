
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  VersionColumn,
  VirtualColumn,
} from 'typeorm';

@Entity('products')
export class Product {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({
    type: 'varchar',
    length: 150,
  })
  name!: string;

  @Column({
    type: 'text',
    nullable: true,
  })
  description!: string | null;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
  })
  price!: string;

  @Column({
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  imageUrl!: string | null;

  @Column({
    type: 'boolean',
    default: true,
  })
  isAvailable!: boolean;

  @Column({
    type: 'int',
    default: 50,
  })
  stock!: number;

  @Column({ name: 'category_id', type: 'integer', nullable: true })
  categoryId!: number | null;

  @VirtualColumn({ type: 'varchar', query: alias =>
    `SELECT name FROM product_categories WHERE id=${alias}.category_id` })
  categoryName!: string | null;

  @VirtualColumn({type:'integer',query:alias =>
    `SELECT coalesce(max(capacity),0) FROM product_recipe_capacity WHERE product_id=${alias}.id`})
  recipeCapacity!: number;

  @VersionColumn({
    default: 1,
  })
  version!: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
