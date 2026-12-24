# معماری فنی مدیرفروش (ModirForoosh)

## ساختار ماژولار مونولیت (Modular Monolith)

```mermaid
flowchart TB
  Browser[کاربر / صاحب فروشگاه / ادمین کل] -->|HTTPS / RTL UI| NextApp[Next.js App Router]
  Storefront[سایت فروش یا اتوماسیون خارجی] -->|POST /api/integrations/webhook| NextApp
  Storefront -->|GET /api/inventory| NextApp

  subgraph Core[هسته سرور]
    NextApp --> Auth[src/lib/auth.ts\nscrypt + HMAC Cookie + Tenant Guard]
    NextApp --> Services[src/lib/services/\nتراکنش سفارش و خرید]
    Services --> Domain[src/lib/domain/\nCOGS • Reorder • Atomic Stock • Quota]
    Services --> Prisma[Prisma ORM + pg Adapter]
  end

  Prisma --> PG[(PostgreSQL)]
```

## دیاگرام موجودیت-رابطه (ER)

```mermaid
erDiagram
  Shop ||--o{ User : has
  Shop ||--o{ Category : owns
  Shop ||--o{ Product : owns
  Product ||--o{ ProductVariant : has
  Shop ||--o{ Customer : has
  Shop ||--o{ Order : receives
  Customer ||--o{ Order : places
  Order ||--o{ OrderItem : contains
  ProductVariant ||--o{ OrderItem : snapshot
  Shop ||--o{ Supplier : works_with
  Supplier ||--o{ PurchaseOrder : issues
  PurchaseOrder ||--o{ PurchaseOrderItem : contains
  ProductVariant ||--o{ InventoryMovement : audited_by
  Shop ||--o{ Expense : records
  Shop ||--o{ WebhookEvent : logs
  Shop ||--o{ SubscriptionPayment : requests
```
