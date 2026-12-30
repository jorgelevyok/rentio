import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Product } from '../products/product.entity.js';
import { User } from '../users/user.entity.js';
import type { PriceChangeType } from './price-change-type.js';

@Entity('price_history')
export class PriceHistory {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({
    name: 'public_id',
    type: 'uuid',
    unique: true,
    default: () => 'uuid_generate_v4()',
  })
  publicId: string;

  @Column({ name: 'user_id', type: 'integer' })
  userId: number;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'product_id', type: 'integer' })
  productId: number;

  @ManyToOne(() => Product, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @Column({
    name: 'previous_cost_price',
    type: 'numeric',
    precision: 14,
    scale: 2,
  })
  previousCostPrice: string;

  @Column({
    name: 'new_cost_price',
    type: 'numeric',
    precision: 14,
    scale: 2,
  })
  newCostPrice: string;

  @Column({
    name: 'previous_sale_price',
    type: 'numeric',
    precision: 14,
    scale: 2,
  })
  previousSalePrice: string;

  @Column({
    name: 'new_sale_price',
    type: 'numeric',
    precision: 14,
    scale: 2,
  })
  newSalePrice: string;

  @Column({ name: 'change_type', type: 'varchar', length: 30 })
  changeType: PriceChangeType;

  @Column({ name: 'batch_id', type: 'uuid', nullable: true })
  batchId: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  reason: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
