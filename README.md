# مدیرفروش (ModirForoosh)

پلتفرم تحت وب **مدیریت یکپارچه فروش، موجودی انبار و سود خالص (OMS)** به‌صورت **عمومی برای همه اصناف (Shop-Agnostic)** و **چندفروشگاهی (Multi-Tenant)**.

## امکانات کلیدی
- **عمومی برای هر نوع آنلاین‌شاپ:** تعریف آزاد واحد اندازه‌گیری (`عدد`، `بسته`، `کیلوگرم` و...) و ویژگی‌های پویای کالا (`attributes` با نوع `JSON`) بدون قفل شدن به صنف خاص.
- **کسر اتمیک موجودی و اسنپ‌شات قیمت:** ثبت سفارش چندقلمی داخل تراکنش دیتابیس (جلوگیری از موجودی منفی) همراه با اسنپ‌شات قیمت خرید و فروش برای محاسبه دقیق `COGS` و سود خالص.
- **تحلیل فروش و پیشنهاد خرید مجدد (Reorder):** محاسبه شفاف سرعت فروش (۷ / ۳۰ / ۹۰ روز)، روزهای باقی‌مانده موجودی و مقدار پیشنهادی خرید مجدد.
- **Webhook Adapter استاندارد:** اندپوینت `POST /api/integrations/webhook` با توکن اختصاصی هر فروشگاه و `Idempotency` برای اتصال به سایت فروش (`WEB`) یا اتوماسیون‌ها + شبیه‌ساز داخلی در صفحه تنظیمات.
- **مدل پلن `FREE` / `PRO` و پنل مدیریت کل (`/admin`):** کنترل سهمیه سمت سرور برای پلن رایگان و صف تایید دستی پرداخت اشتراک.

## پیش‌نیازها
- Node.js 20 یا 22
- PostgreSQL 16 (یا Docker)

## راه‌اندازی محلی
1. نصب وابستگی‌ها:
   ```bash
   npm install
   ```
2. ساخت فایل `.env` از روی `.env.example` و تنظیم متغیرها (`DATABASE_URL`، `SESSION_SECRET`، `SUPER_ADMIN_EMAIL`، `SUPER_ADMIN_PASSWORD`).
3. اجرای PostgreSQL محلی:
   ```bash
   docker compose up -d
   ```
4. اعمال اسکیما و داده‌های نمونه:
   ```bash
   npx prisma migrate dev --name init_schema
   npm run db:seed
   ```
5. اجرای برنامه:
   ```bash
   npm run dev
   ```

## تست و کنترل کیفیت
```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## استقرار تولید (Docker / PaaS + Cloudflare HTTPS)
1. یک دیتابیس PostgreSQL آنلاین بسازید و رشته اتصال آن را در متغیر `DATABASE_URL` پنل هاست وارد کنید.
2. متغیرهای `SESSION_SECRET` (رشته تصادفی قوی)، `SUPER_ADMIN_EMAIL`، `SUPER_ADMIN_PASSWORD` و `NODE_ENV=production` را تنظیم کنید.
3. پروژه با `Dockerfile` بهینه تولید (حالت `standalone`) آماده استقرار است. پس از استقرار، `npx prisma migrate deploy` را اجرا کنید.
4. در Cloudflare رکورد `CNAME` / `A` را ابتدا با حالت `DNS only` برای صدور SSL تنظیم کنید و سپس در بخش `SSL/TLS` حالت `Full (strict)` و `Always Use HTTPS` را فعال نمایید.

## محدودیت‌ها و نقشه توسعه آینده
- اتصال مستقیم به API رسمی متا/اینستاگرام/واتساپ، درگاه پرداخت مستقیم بانکی (نیازمند اینماد) و OTP پیامکی در نسخه فعلی از طریق **Webhook Adapter** و تایید دستی اشتراک جایگزین شده‌اند و برای نسخه‌های آینده قابل افزودن هستند.
- مستندات بیشتر در `docs/architecture.md` و `docs/api.md` قرار دارد.
