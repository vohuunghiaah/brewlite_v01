import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

export const USER_EMAIL_UNIQUE = 'UQ_users_email';

@Entity('users')
@Unique(USER_EMAIL_UNIQUE, ['email'])
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 254 })
  email: string;

  @Column({ type: 'varchar', length: 60, select: false })
  passwordHash: string;

  @Column({ type: 'varchar', length: 12, default: 'CUSTOMER' })
  role!: 'CUSTOMER' | 'STAFF' | 'ADMIN';

  @Column({ name:'session_version', type:'integer', default:0 })
  sessionVersion!: number;

  @CreateDateColumn()
  createdAt: Date;
}
