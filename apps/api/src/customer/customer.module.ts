import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminGuard } from '../auth/admin.guard';
import { AccountDirectoryController } from './account-directory.controller';
import { CustomerController } from './customer.controller';
import { RecoveryService } from './recovery.service';

@Module({
  imports: [AuthModule],
  controllers: [CustomerController, AccountDirectoryController],
  providers: [RecoveryService, AdminGuard],
})
export class CustomerModule {}
