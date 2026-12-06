import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CustomerController } from './customer.controller';
import { RecoveryService } from './recovery.service';

@Module({
  imports: [AuthModule],
  controllers: [CustomerController],
  providers: [RecoveryService],
})
export class CustomerModule {}
