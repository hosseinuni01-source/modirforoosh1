# مستند اندپوینت‌های API مدیرفروش

## ۱. سلامت و احراز هویت
- `GET /api/health` — بررسی اتصال زنده PostgreSQL (`200` یا `503`)
- `POST /api/auth/register` — ثبت‌نام و ایجاد فروشگاه روی پلن `FREE`
- `POST /api/auth/login` — ورود و تنظیم کوکی نشست امضاشده (`HttpOnly`)
- `POST /api/auth/logout` — خروج
- `GET /api/auth/me` — دریافت اطلاعات امن کاربر و فروشگاه

## ۲. عملیات فروشگاه (ایزوله با `shopId`)
- `GET / POST /api/categories`
- `GET / POST /api/products` و `PATCH / DELETE /api/products/[id]`
- `POST /api/variants/[id]/adjust` — اصلاح دستی موجودی با دلیل اجباری
- `GET / POST /api/customers` و `PATCH / DELETE /api/customers/[id]`
- `GET / POST /api/suppliers` و `PATCH / DELETE /api/suppliers/[id]`
- `GET / POST /api/orders` و `GET / PATCH /api/orders/[id]`
- `GET / POST /api/purchases` و `POST /api/purchases/[id]/receive`
- `GET / POST /api/expenses` و `DELETE /api/expenses/[id]`
- `GET /api/finance/summary`
- `GET /api/analytics?days=30`

## ۳. یکپارچه‌سازی Webhook Adapter

### ثبت سفارش از بیرون (`POST /api/integrations/webhook`)
هدر اجباری: `X-Webhook-Token: mf_wh_...`

```json
{
  "source": "WEB",
  "externalEventId": "web-order-9041",
  "customer": {
    "fullName": "مهدی رضایی",
    "phone": "09120001122",
    "address": "تهران، خیابان ولیعصر"
  },
  "paymentStatus": "PAID",
  "shippingFee": 65000,
  "discountAmount": 0,
  "items": [
    { "sku": "TECH-QCY-BLK", "quantity": 1 }
  ]
}
```

### خواندن موجودی زنده (`GET /api/inventory?sku=TECH-QCY-BLK`)
هدر اجباری: `X-Webhook-Token: mf_wh_...`
