import { createHmac, timingSafeEqual } from 'node:crypto';
import { BadRequestException, BeforeApplicationShutdown, Injectable, Logger, OnApplicationBootstrap, ServiceUnavailableException } from '@nestjs/common';
import { hash } from 'bcryptjs';
import { createTransport } from 'nodemailer';
import { DataSource } from 'typeorm';

function settings() {
  const { RESET_MAIL_HOST:host, RESET_MAIL_FROM:from, RESET_TOKEN_SECRET:key, FRONTEND_URL:origin } = process.env;
  if (!host || !from || !origin || !key || Buffer.byteLength(key)<32) return null;
  let web: URL;
  try { web = new URL(origin); } catch { return null; }
  const local = process.env.NODE_ENV!=='production' && ['localhost','127.0.0.1'].includes(web.hostname);
  if (web.protocol!=='https:' && !(local && web.protocol==='http:')) return null;
  const port = Number(process.env.RESET_MAIL_PORT ?? 587);
  if (!Number.isInteger(port) || port<1 || port>65535) return null;
  return { origin:web.origin, key, from, host, port, local };
}

@Injectable()
export class RecoveryService implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger(RecoveryService.name);
  private timer?: NodeJS.Timeout;
  private active?: Promise<void>;
  private stopping = false;
  constructor(private readonly db: DataSource) {}

  onApplicationBootstrap() {
    if (!settings()) return;
    this.tick();
    this.timer=setInterval(()=>this.tick(),5000);
    this.timer.unref();
  }

  async beforeApplicationShutdown() {
    this.stopping=true;
    clearInterval(this.timer);
    await this.active;
  }

  async request(email: string, address: string) {
    const config=settings();
    if (!config) throw new ServiceUnavailableException('Cửa hàng chưa bật email khôi phục.');
    const bucket=createHmac('sha256',config.key).update('rate:'+address).digest('hex');
    await this.db.transaction(async tx=>{
      const [limit]=await tx.query(`INSERT INTO recovery_request_limits(bucket,attempts,window_start) VALUES($1,1,now())
        ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN recovery_request_limits.window_start<=now()-interval '1 minute'
          THEN 1 ELSE least(recovery_request_limits.attempts+1,61) END,
        window_start=CASE WHEN recovery_request_limits.window_start<=now()-interval '1 minute' THEN now() ELSE recovery_request_limits.window_start END
        RETURNING attempts`,[bucket]);
      if (limit.attempts>60) return;
      const [user]=await tx.query('SELECT id FROM users WHERE email=$1 FOR NO KEY UPDATE',[email.trim().toLowerCase()]);
      if (!user) return;
      await tx.query(`INSERT INTO password_reset_requests(user_id) SELECT $1 WHERE NOT EXISTS (
        SELECT FROM password_reset_requests WHERE user_id=$1 AND created_at>now()-interval '1 minute')
        AND (SELECT count(*) FROM password_reset_requests WHERE user_id=$1 AND created_at>now()-interval '1 hour')<3`,[user.id]);
    });
    this.tick();
    return { requested:true };
  }

  async reset(token: string, password: string) {
    const config=settings();
    if (!config) throw new ServiceUnavailableException('Cửa hàng chưa bật email khôi phục.');
    const invalid = () => new BadRequestException('Liên kết khôi phục không còn hiệu lực.');
    const [id,proof]=token.split('.');
    const expected=this.proof(id,config.key);
    if (proof.length!==expected.length || !timingSafeEqual(Buffer.from(proof),Buffer.from(expected))) throw invalid();
    const [request]=await this.db.query(`SELECT user_id FROM password_reset_requests WHERE id=$1
      AND expires_at>clock_timestamp() AND consumed_at IS NULL`,[id]);
    if (!request) throw invalid();
    const passwordHash=await hash(password,10);
    await this.db.transaction(async tx=>{
      await tx.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[request.user_id]);
      const [valid]=await tx.query(`SELECT id FROM password_reset_requests WHERE id=$1 AND user_id=$2
        AND consumed_at IS NULL AND expires_at>clock_timestamp() FOR UPDATE`,[id,request.user_id]);
      if (!valid) throw invalid();
      await tx.query('UPDATE users SET "passwordHash"=$1,session_version=session_version+1 WHERE id=$2',[passwordHash,request.user_id]);
      await tx.query('UPDATE password_reset_requests SET consumed_at=clock_timestamp() WHERE user_id=$1 AND consumed_at IS NULL',[request.user_id]);
    });
  }

  private proof(id: string, key: string) {
    return createHmac('sha256',key).update('reset-v1:'+id).digest('base64url');
  }

  private tick() {
    if (this.active || this.stopping) return;
    this.active=this.deliver().catch(()=>this.logger.warn('Không thể xử lý hàng đợi email khôi phục.'))
      .finally(()=>{this.active=undefined;});
  }

  private async deliver() {
    const config=settings();
    if (!config) return;
    const transport=createTransport({ host:config.host, port:config.port, secure:config.port===465,
      requireTLS:!config.local, auth:process.env.RESET_MAIL_USER ? {user:process.env.RESET_MAIL_USER,pass:process.env.RESET_MAIL_PASSWORD} : undefined,
      connectionTimeout:5000,greetingTimeout:5000,socketTimeout:10000,disableFileAccess:true,disableUrlAccess:true });
    try {
      for (let n=0;n<20 && !this.stopping;n++) {
        const [job]=await this.db.query(`WITH due AS (SELECT id FROM password_reset_requests WHERE consumed_at IS NULL
          AND delivered_at IS NULL AND expires_at>now() AND next_attempt<=now() AND attempts<5
          ORDER BY next_attempt,id LIMIT 1 FOR UPDATE SKIP LOCKED), claimed AS (
          UPDATE password_reset_requests r SET next_attempt=clock_timestamp()+interval '1 minute', attempts=attempts+1
          FROM due WHERE r.id=due.id RETURNING r.id,r.user_id)
          SELECT c.id,u.email FROM claimed c JOIN users u ON u.id=c.user_id`);
        if (!job) break;
        const url=new URL('/password',config.origin);
        url.hash=job.id+'.'+this.proof(job.id,config.key);
        try {
          await transport.sendMail({from:config.from,to:{name:'',address:job.email},subject:'Khôi phục mật khẩu BrewLite',
            text:'Mở liên kết sau trong vòng 20 phút kể từ khi yêu cầu để đặt mật khẩu mới.\n\n'+url.href+'\n\nNếu bạn không yêu cầu, bạn có thể bỏ qua thư này.'});
          await this.db.query('UPDATE password_reset_requests SET delivered_at=clock_timestamp() WHERE id=$1',[job.id]);
        } catch { this.logger.warn('Gửi email khôi phục chưa thành công. Lịch thử lại đã được lưu.'); }
      }
      await this.db.query("DELETE FROM recovery_request_limits WHERE window_start<now()-interval '2 hours'");
    } finally { transport.close(); }
  }
}
