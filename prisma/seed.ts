import "dotenv/config";
import {
  ExpenseCategory,
  FulfillmentStatus,
  InventoryMovementType,
  OrderChannel,
  PaymentStatus,
  PlanTier,
  PrismaClient,
  PurchaseStatus,
  ShopStatus,
  UserRole,
} from "@prisma/client";
import { hashPassword } from "../src/lib/password";

import { PrismaPg } from "@prisma/adapter-pg";
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not set in environment.");
}
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

interface VariantSeed {
  id: string;
  productId: string;
  sku: string;
  title: string;
  attributes: Record<string, string>;
  buyPrice: number;
  salePrice: number;
  stock: number;
  minStock: number;
}

interface ProductSeed {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  unit: string;
}

interface OrderSeedSpec {
  suffix: string;
  customerIndex: number;
  channel: OrderChannel;
  paymentStatus: PaymentStatus;
  fulfillmentStatus: FulfillmentStatus;
  daysAgo: number;
  shippingFee: number;
  discountAmount: number;
  items: Array<{ variantIndex: number; quantity: number }>;
  paymentMethod?: string;
}

function daysAgoDate(daysAgo: number): Date {
  return new Date(Date.now() - daysAgo * 86400000);
}

async function seedShopData(params: {
  shopId: string;
  shopName: string;
  businessType: string;
  planTier: PlanTier;
  maxProducts: number;
  maxMonthlyOrders: number;
  ownerId: string;
  ownerEmail: string;
  ownerName: string;
  demoPassword: string;
  prefix: string;
  categories: Array<{ id: string; name: string }>;
  products: ProductSeed[];
  variants: VariantSeed[];
  customers: Array<{ id: string; fullName: string; phone: string; address: string }>;
  suppliers: Array<{ id: string; name: string; phone: string; contactInfo: string }>;
  orders: OrderSeedSpec[];
  expenses: Array<{
    id: string;
    category: ExpenseCategory;
    title: string;
    amount: number;
    daysAgo: number;
  }>;
}) {
  await db.shop.upsert({
    where: { id: params.shopId },
    update: {},
    create: {
      id: params.shopId,
      name: params.shopName,
      businessType: params.businessType,
      currency: "تومان",
      planTier: params.planTier,
      status: ShopStatus.ACTIVE,
      maxProducts: params.maxProducts,
      maxMonthlyOrders: params.maxMonthlyOrders,
      leadTimeDays: 7,
      safetyBufferDays: 14,
    },
  });

  await db.user.upsert({
    where: { email: params.ownerEmail },
    update: {},
    create: {
      id: params.ownerId,
      email: params.ownerEmail,
      passwordHash: hashPassword(params.demoPassword),
      fullName: params.ownerName,
      role: UserRole.SHOP_OWNER,
      shopId: params.shopId,
    },
  });

  for (const cat of params.categories) {
    await db.category.upsert({
      where: { id: cat.id },
      update: {},
      create: {
        id: cat.id,
        shopId: params.shopId,
        name: cat.name,
      },
    });
  }

  for (const prod of params.products) {
    await db.product.upsert({
      where: { id: prod.id },
      update: {},
      create: {
        id: prod.id,
        shopId: params.shopId,
        categoryId: prod.categoryId,
        name: prod.name,
        description: prod.description,
        unit: prod.unit,
        isActive: true,
      },
    });
  }

  for (const v of params.variants) {
    await db.productVariant.upsert({
      where: { id: v.id },
      update: {},
      create: {
        id: v.id,
        shopId: params.shopId,
        productId: v.productId,
        sku: v.sku,
        title: v.title,
        attributes: v.attributes,
        buyPrice: BigInt(v.buyPrice),
        salePrice: BigInt(v.salePrice),
        stock: v.stock,
        minStock: v.minStock,
      },
    });
  }

  for (const c of params.customers) {
    await db.customer.upsert({
      where: { id: c.id },
      update: {},
      create: {
        id: c.id,
        shopId: params.shopId,
        fullName: c.fullName,
        phone: c.phone,
        address: c.address,
      },
    });
  }

  for (const s of params.suppliers) {
    await db.supplier.upsert({
      where: { id: s.id },
      update: {},
      create: {
        id: s.id,
        shopId: params.shopId,
        name: s.name,
        phone: s.phone,
        contactInfo: s.contactInfo,
      },
    });
  }

  // ۲ فاکتور خرید (یکی RECEIVED و یکی DRAFT)
  const po1Id = `${params.prefix}-po-1`;
  const po1Extra = 180000;
  const po1Item1 = params.variants[0];
  const po1Item2 = params.variants[1];
  const po1Line1 = po1Item1.buyPrice * 12;
  const po1Line2 = po1Item2.buyPrice * 10;
  const po1Total = po1Line1 + po1Line2 + po1Extra;
  const po1Date = daysAgoDate(40);

  await db.purchaseOrder.upsert({
    where: { id: po1Id },
    update: {},
    create: {
      id: po1Id,
      shopId: params.shopId,
      supplierId: params.suppliers[0].id,
      status: PurchaseStatus.RECEIVED,
      extraCost: BigInt(po1Extra),
      totalCost: BigInt(po1Total),
      receivedAt: po1Date,
      notes: "تامین اولیه موجودی انبار",
      createdAt: po1Date,
    },
  });

  await db.purchaseOrderItem.upsert({
    where: { id: `${po1Id}-item-1` },
    update: {},
    create: {
      id: `${po1Id}-item-1`,
      shopId: params.shopId,
      purchaseOrderId: po1Id,
      variantId: po1Item1.id,
      quantity: 12,
      unitCost: BigInt(po1Item1.buyPrice),
      lineTotal: BigInt(po1Line1),
    },
  });

  await db.purchaseOrderItem.upsert({
    where: { id: `${po1Id}-item-2` },
    update: {},
    create: {
      id: `${po1Id}-item-2`,
      shopId: params.shopId,
      purchaseOrderId: po1Id,
      variantId: po1Item2.id,
      quantity: 10,
      unitCost: BigInt(po1Item2.buyPrice),
      lineTotal: BigInt(po1Line2),
    },
  });

  await db.inventoryMovement.upsert({
    where: { id: `${po1Id}-mov-1` },
    update: {},
    create: {
      id: `${po1Id}-mov-1`,
      shopId: params.shopId,
      variantId: po1Item1.id,
      type: InventoryMovementType.PURCHASE_IN,
      quantityDelta: 12,
      reason: "ورود فاکتور خرید اولیه",
      referenceType: "PurchaseOrder",
      referenceId: po1Id,
      createdByUserId: params.ownerId,
      createdAt: po1Date,
    },
  });

  await db.inventoryMovement.upsert({
    where: { id: `${po1Id}-mov-2` },
    update: {},
    create: {
      id: `${po1Id}-mov-2`,
      shopId: params.shopId,
      variantId: po1Item2.id,
      type: InventoryMovementType.PURCHASE_IN,
      quantityDelta: 10,
      reason: "ورود فاکتور خرید اولیه",
      referenceType: "PurchaseOrder",
      referenceId: po1Id,
      createdByUserId: params.ownerId,
      createdAt: po1Date,
    },
  });

  const po2Id = `${params.prefix}-po-2`;
  const po2Item = params.variants[2];
  const po2Line = po2Item.buyPrice * 15;
  const po2Extra = 120000;
  const po2Date = daysAgoDate(3);

  await db.purchaseOrder.upsert({
    where: { id: po2Id },
    update: {},
    create: {
      id: po2Id,
      shopId: params.shopId,
      supplierId: params.suppliers[1].id,
      status: PurchaseStatus.DRAFT,
      extraCost: BigInt(po2Extra),
      totalCost: BigInt(po2Line + po2Extra),
      receivedAt: null,
      notes: "سفارش پیش‌نویس برای شارژ مجدد انبار",
      createdAt: po2Date,
    },
  });

  await db.purchaseOrderItem.upsert({
    where: { id: `${po2Id}-item-1` },
    update: {},
    create: {
      id: `${po2Id}-item-1`,
      shopId: params.shopId,
      purchaseOrderId: po2Id,
      variantId: po2Item.id,
      quantity: 15,
      unitCost: BigInt(po2Item.buyPrice),
      lineTotal: BigInt(po2Line),
    },
  });

  // ۲۰ سفارش در ۴۵ روز اخیر + آیتم‌ها با اسنپ‌شات + گردش موجودی
  for (const spec of params.orders) {
    const orderId = `${params.prefix}-ord-${spec.suffix}`;
    const orderNumber = `${params.prefix.toUpperCase()}-10${spec.suffix}`;
    const customer = params.customers[spec.customerIndex];
    const orderDate = daysAgoDate(spec.daysAgo);

    let itemsSum = BigInt(0);
    const resolvedItems = spec.items.map((item, idx) => {
      const variant = params.variants[item.variantIndex];
      const saleSnap = BigInt(variant.salePrice);
      const costSnap = BigInt(variant.buyPrice);
      const lineTotal = saleSnap * BigInt(item.quantity);
      itemsSum += lineTotal;
      return {
        id: `${orderId}-item-${idx + 1}`,
        variantId: variant.id,
        quantity: item.quantity,
        unitSalePriceSnapshot: saleSnap,
        unitCostPriceSnapshot: costSnap,
        lineTotal,
      };
    });

    const shippingFee = BigInt(spec.shippingFee);
    const discountAmount = BigInt(spec.discountAmount);
    const rawTotal = itemsSum + shippingFee - discountAmount;
    const totalAmount = rawTotal > BigInt(0) ? rawTotal : BigInt(0);

    let paidAmount = BigInt(0);
    if (spec.paymentStatus === PaymentStatus.PAID || spec.paymentStatus === PaymentStatus.REFUNDED) {
      paidAmount = totalAmount;
    } else if (spec.paymentStatus === PaymentStatus.PARTIAL) {
      paidAmount = totalAmount / BigInt(2);
    }

    await db.order.upsert({
      where: { id: orderId },
      update: {},
      create: {
        id: orderId,
        shopId: params.shopId,
        customerId: customer.id,
        orderNumber,
        channel: spec.channel,
        paymentStatus: spec.paymentStatus,
        paidAmount,
        paymentMethod: spec.paymentMethod ?? "کارت‌به‌کارت",
        paymentReference:
          spec.paymentStatus === PaymentStatus.UNPAID
            ? null
            : `REF-${params.prefix.toUpperCase()}-${spec.suffix}`,
        fulfillmentStatus: spec.fulfillmentStatus,
        shippingFee,
        discountAmount,
        totalAmount,
        createdAt: orderDate,
      },
    });

    for (const item of resolvedItems) {
      await db.orderItem.upsert({
        where: { id: item.id },
        update: {},
        create: {
          id: item.id,
          shopId: params.shopId,
          orderId,
          variantId: item.variantId,
          quantity: item.quantity,
          unitSalePriceSnapshot: item.unitSalePriceSnapshot,
          unitCostPriceSnapshot: item.unitCostPriceSnapshot,
          lineTotal: item.lineTotal,
        },
      });

      await db.inventoryMovement.upsert({
        where: { id: `${item.id}-sale-out` },
        update: {},
        create: {
          id: `${item.id}-sale-out`,
          shopId: params.shopId,
          variantId: item.variantId,
          type: InventoryMovementType.SALE_OUT,
          quantityDelta: -item.quantity,
          reason: `کسر بابت سفارش ${orderNumber}`,
          referenceType: "Order",
          referenceId: orderId,
          createdByUserId: params.ownerId,
          createdAt: orderDate,
        },
      });

      if (spec.fulfillmentStatus === FulfillmentStatus.CANCELLED) {
        await db.inventoryMovement.upsert({
          where: { id: `${item.id}-cancel-in` },
          update: {},
          create: {
            id: `${item.id}-cancel-in`,
            shopId: params.shopId,
            variantId: item.variantId,
            type: InventoryMovementType.ORDER_CANCEL_IN,
            quantityDelta: item.quantity,
            reason: `بازگشت موجودی بابت لغو سفارش ${orderNumber}`,
            referenceType: "Order",
            referenceId: orderId,
            createdByUserId: params.ownerId,
            createdAt: orderDate,
          },
        });
      }
    }
  }

  for (const exp of params.expenses) {
    const expDate = daysAgoDate(exp.daysAgo);
    await db.expense.upsert({
      where: { id: exp.id },
      update: {},
      create: {
        id: exp.id,
        shopId: params.shopId,
        category: exp.category,
        title: exp.title,
        amount: BigInt(exp.amount),
        incurredAt: expDate,
        createdAt: expDate,
      },
    });
  }
}

const DEFAULT_ORDERS: OrderSeedSpec[] = [
  { suffix: "01", customerIndex: 0, channel: OrderChannel.INSTAGRAM, paymentStatus: PaymentStatus.PAID, fulfillmentStatus: FulfillmentStatus.DELIVERED, daysAgo: 44, shippingFee: 65000, discountAmount: 0, items: [{ variantIndex: 0, quantity: 1 }] },
  { suffix: "02", customerIndex: 1, channel: OrderChannel.WHATSAPP, paymentStatus: PaymentStatus.PAID, fulfillmentStatus: FulfillmentStatus.DELIVERED, daysAgo: 41, shippingFee: 65000, discountAmount: 50000, items: [{ variantIndex: 1, quantity: 2 }] },
  { suffix: "03", customerIndex: 2, channel: OrderChannel.WEB, paymentStatus: PaymentStatus.PAID, fulfillmentStatus: FulfillmentStatus.DELIVERED, daysAgo: 38, shippingFee: 0, discountAmount: 0, items: [{ variantIndex: 2, quantity: 1 }, { variantIndex: 4, quantity: 1 }] },
  { suffix: "04", customerIndex: 3, channel: OrderChannel.TELEGRAM, paymentStatus: PaymentStatus.REFUNDED, fulfillmentStatus: FulfillmentStatus.CANCELLED, daysAgo: 35, shippingFee: 65000, discountAmount: 0, items: [{ variantIndex: 3, quantity: 1 }] },
  { suffix: "05", customerIndex: 4, channel: OrderChannel.INSTAGRAM, paymentStatus: PaymentStatus.PAID, fulfillmentStatus: FulfillmentStatus.DELIVERED, daysAgo: 32, shippingFee: 70000, discountAmount: 0, items: [{ variantIndex: 5, quantity: 2 }] },
  { suffix: "06", customerIndex: 5, channel: OrderChannel.MANUAL, paymentStatus: PaymentStatus.PAID, fulfillmentStatus: FulfillmentStatus.DELIVERED, daysAgo: 28, shippingFee: 0, discountAmount: 40000, items: [{ variantIndex: 6, quantity: 1 }] },
  { suffix: "07", customerIndex: 6, channel: OrderChannel.WEB, paymentStatus: PaymentStatus.PAID, fulfillmentStatus: FulfillmentStatus.DELIVERED, daysAgo: 25, shippingFee: 70000, discountAmount: 0, items: [{ variantIndex: 7, quantity: 1 }, { variantIndex: 8, quantity: 2 }] },
  { suffix: "08", customerIndex: 7, channel: OrderChannel.INSTAGRAM, paymentStatus: PaymentStatus.PARTIAL, fulfillmentStatus: FulfillmentStatus.SHIPPED, daysAgo: 22, shippingFee: 75000, discountAmount: 0, items: [{ variantIndex: 9, quantity: 2 }] },
  { suffix: "09", customerIndex: 0, channel: OrderChannel.WHATSAPP, paymentStatus: PaymentStatus.PAID, fulfillmentStatus: FulfillmentStatus.DELIVERED, daysAgo: 20, shippingFee: 75000, discountAmount: 30000, items: [{ variantIndex: 0, quantity: 2 }] },
  { suffix: "10", customerIndex: 2, channel: OrderChannel.TELEGRAM, paymentStatus: PaymentStatus.PAID, fulfillmentStatus: FulfillmentStatus.SHIPPED, daysAgo: 18, shippingFee: 75000, discountAmount: 0, items: [{ variantIndex: 10, quantity: 1 }] },
  { suffix: "11", customerIndex: 3, channel: OrderChannel.INSTAGRAM, paymentStatus: PaymentStatus.PAID, fulfillmentStatus: FulfillmentStatus.DELIVERED, daysAgo: 16, shippingFee: 0, discountAmount: 0, items: [{ variantIndex: 11, quantity: 2 }] },
  { suffix: "12", customerIndex: 4, channel: OrderChannel.WEB, paymentStatus: PaymentStatus.PAID, fulfillmentStatus: FulfillmentStatus.SHIPPED, daysAgo: 14, shippingFee: 75000, discountAmount: 50000, items: [{ variantIndex: 2, quantity: 2 }] },
  { suffix: "13", customerIndex: 5, channel: OrderChannel.WHATSAPP, paymentStatus: PaymentStatus.UNPAID, fulfillmentStatus: FulfillmentStatus.CANCELLED, daysAgo: 12, shippingFee: 75000, discountAmount: 0, items: [{ variantIndex: 4, quantity: 1 }] },
  { suffix: "14", customerIndex: 6, channel: OrderChannel.INSTAGRAM, paymentStatus: PaymentStatus.PAID, fulfillmentStatus: FulfillmentStatus.SHIPPED, daysAgo: 10, shippingFee: 75000, discountAmount: 0, items: [{ variantIndex: 1, quantity: 1 }, { variantIndex: 6, quantity: 1 }] },
  { suffix: "15", customerIndex: 7, channel: OrderChannel.MANUAL, paymentStatus: PaymentStatus.PARTIAL, fulfillmentStatus: FulfillmentStatus.PREPARING, daysAgo: 8, shippingFee: 80000, discountAmount: 0, items: [{ variantIndex: 3, quantity: 2 }] },
  { suffix: "16", customerIndex: 1, channel: OrderChannel.WEB, paymentStatus: PaymentStatus.PAID, fulfillmentStatus: FulfillmentStatus.PREPARING, daysAgo: 6, shippingFee: 80000, discountAmount: 0, items: [{ variantIndex: 5, quantity: 1 }, { variantIndex: 9, quantity: 1 }] },
  { suffix: "17", customerIndex: 0, channel: OrderChannel.TELEGRAM, paymentStatus: PaymentStatus.PAID, fulfillmentStatus: FulfillmentStatus.PREPARING, daysAgo: 5, shippingFee: 0, discountAmount: 25000, items: [{ variantIndex: 7, quantity: 2 }] },
  { suffix: "18", customerIndex: 3, channel: OrderChannel.INSTAGRAM, paymentStatus: PaymentStatus.UNPAID, fulfillmentStatus: FulfillmentStatus.NEW, daysAgo: 3, shippingFee: 80000, discountAmount: 0, items: [{ variantIndex: 8, quantity: 1 }] },
  { suffix: "19", customerIndex: 4, channel: OrderChannel.WHATSAPP, paymentStatus: PaymentStatus.PAID, fulfillmentStatus: FulfillmentStatus.NEW, daysAgo: 2, shippingFee: 80000, discountAmount: 0, items: [{ variantIndex: 10, quantity: 2 }] },
  { suffix: "20", customerIndex: 6, channel: OrderChannel.WEB, paymentStatus: PaymentStatus.PAID, fulfillmentStatus: FulfillmentStatus.NEW, daysAgo: 1, shippingFee: 80000, discountAmount: 0, items: [{ variantIndex: 0, quantity: 1 }, { variantIndex: 11, quantity: 1 }] },
];

async function main() {
  const adminEmail = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.SUPER_ADMIN_PASSWORD?.trim();
  if (!adminEmail || !adminPassword) {
    throw new Error(
      "SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be set in environment before running seed."
    );
  }
  const demoPassword = process.env.DEMO_SHOP_PASSWORD?.trim() || "DemoShop123!";

  await db.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      id: "seed-super-admin",
      email: adminEmail,
      passwordHash: hashPassword(adminPassword),
      fullName: "مدیر کل پلتفرم",
      role: UserRole.SUPER_ADMIN,
      shopId: null,
    },
  });

  // فروشگاه ۱: لوازم دیجیتال و جانبی (پلن FREE)
  await seedShopData({
    shopId: "seed-shop-tech",
    shopName: "تک‌شاپ پارسیان",
    businessType: "لوازم دیجیتال و جانبی",
    planTier: PlanTier.FREE,
    maxProducts: 30,
    maxMonthlyOrders: 50,
    ownerId: "seed-owner-tech",
    ownerEmail: "owner.tech@modirforoosh.demo",
    ownerName: "مهدی کریمی",
    demoPassword,
    prefix: "tech",
    categories: [
      { id: "tech-cat-1", name: "صوتی و هدفون" },
      { id: "tech-cat-2", name: "شارژر و کابل" },
      { id: "tech-cat-3", name: "لوازم جانبی موبایل" },
    ],
    products: [
      { id: "tech-p-1", categoryId: "tech-cat-1", name: "هدفون بی‌سیم QCY T13", description: "دارای میکروفون ENC و کیس شارژ", unit: "عدد" },
      { id: "tech-p-2", categoryId: "tech-cat-1", name: "اسپیکر بلوتوثی قابل‌حمل", description: "ضدآب IPX5 با باتری ۱۰ ساعته", unit: "عدد" },
      { id: "tech-p-3", categoryId: "tech-cat-2", name: "آداپتور شارژ سریع ۲۰ وات", description: "پشتیبانی از PD مناسب آیفون و اندروید", unit: "عدد" },
      { id: "tech-p-4", categoryId: "tech-cat-2", name: "کابل تایپ‌سی بافته شده", description: "روکش کنفی مقاوم با طول ۱.۵ متر", unit: "عدد" },
      { id: "tech-p-5", categoryId: "tech-cat-3", name: "پاوربانک ۱۰ هزار میلی‌آمپر", description: "خروجی سریع دوپورت USB و Type-C", unit: "عدد" },
      { id: "tech-p-6", categoryId: "tech-cat-3", name: "پایه نگهدارنده رومیزی موبایل", description: "آلومینیومی قابل تنظیم زاویه", unit: "عدد" },
    ],
    variants: [
      { id: "tech-v-1", productId: "tech-p-1", sku: "TECH-QCY-BLK", title: "مشکی", attributes: { رنگ: "مشکی", گارانتی: "۱۲ ماهه" }, buyPrice: 820000, salePrice: 1250000, stock: 18, minStock: 6 },
      { id: "tech-v-2", productId: "tech-p-1", sku: "TECH-QCY-WHT", title: "سفید", attributes: { رنگ: "سفید", گارانتی: "۱۲ ماهه" }, buyPrice: 820000, salePrice: 1250000, stock: 4, minStock: 6 },
      { id: "tech-v-3", productId: "tech-p-2", sku: "TECH-SPK-BLK", title: "مشکی مات", attributes: { رنگ: "مشکی", گارانتی: "۶ ماهه" }, buyPrice: 1450000, salePrice: 2150000, stock: 9, minStock: 4 },
      { id: "tech-v-4", productId: "tech-p-2", sku: "TECH-SPK-BLU", title: "آبی سرمه‌ای", attributes: { رنگ: "آبی", گارانتی: "۶ ماهه" }, buyPrice: 1450000, salePrice: 2150000, stock: 11, minStock: 4 },
      { id: "tech-v-5", productId: "tech-p-3", sku: "TECH-CHG-20W", title: "دوپین اروپایی ۲۰W", attributes: { توان: "۲۰ وات", رنگ: "سفید", گارانتی: "۱۸ ماهه" }, buyPrice: 410000, salePrice: 680000, stock: 25, minStock: 8 },
      { id: "tech-v-6", productId: "tech-p-3", sku: "TECH-CHG-30W", title: "فست ۳۰W", attributes: { توان: "۳۰ وات", رنگ: "مشکی", گارانتی: "۱۸ ماهه" }, buyPrice: 620000, salePrice: 980000, stock: 14, minStock: 5 },
      { id: "tech-v-7", productId: "tech-p-4", sku: "TECH-CBL-1M", title: "۱ متری مشکی", attributes: { طول: "۱ متر", رنگ: "مشکی" }, buyPrice: 140000, salePrice: 260000, stock: 40, minStock: 10 },
      { id: "tech-v-8", productId: "tech-p-4", sku: "TECH-CBL-2M", title: "۲ متری خاکستری", attributes: { طول: "۲ متر", رنگ: "خاکستری" }, buyPrice: 190000, salePrice: 340000, stock: 3, minStock: 8 },
      { id: "tech-v-9", productId: "tech-p-5", sku: "TECH-PB-10K", title: "۱۰هزار مشکی", attributes: { ظرفیت: "۱۰۰۰۰ میلی‌آمپر", رنگ: "مشکی", گارانتی: "۱۲ ماهه" }, buyPrice: 980000, salePrice: 1490000, stock: 12, minStock: 4 },
      { id: "tech-v-10", productId: "tech-p-5", sku: "TECH-PB-20K", title: "۲۰هزار مشکی", attributes: { ظرفیت: "۲۰۰۰۰ میلی‌آمپر", رنگ: "مشکی", گارانتی: "۱۲ ماهه" }, buyPrice: 1480000, salePrice: 2290000, stock: 7, minStock: 4 },
      { id: "tech-v-11", productId: "tech-p-6", sku: "TECH-STD-SLV", title: "نقره‌ای", attributes: { رنگ: "نقره‌ای", جنس: "آلومینیوم" }, buyPrice: 280000, salePrice: 490000, stock: 20, minStock: 5 },
      { id: "tech-v-12", productId: "tech-p-6", sku: "TECH-STD-GRY", title: "خاکستری فضایی", attributes: { رنگ: "خاکستری", جنس: "آلومینیوم" }, buyPrice: 280000, salePrice: 490000, stock: 16, minStock: 5 },
    ],
    customers: [
      { id: "tech-c-1", fullName: "امیرحسین مرادی", phone: "09121001001", address: "تهران، ونک" },
      { id: "tech-c-2", fullName: "سارا نجفی", phone: "09121001002", address: "کرج، گوهردشت" },
      { id: "tech-c-3", fullName: "رضا محمدی", phone: "09121001003", address: "اصفهان، شیخ صدوق" },
      { id: "tech-c-4", fullName: "نگار اکبری", phone: "09121001004", address: "شیراز، معالی‌آباد" },
      { id: "tech-c-5", fullName: "پویا حسینی", phone: "09121001005", address: "مشهد، بلوار وکیل‌آباد" },
      { id: "tech-c-6", fullName: "الهام قاسمی", phone: "09121001006", address: "تبریز، آبرسان" },
      { id: "tech-c-7", fullName: "محمدرضا طاهری", phone: "09121001007", address: "سمنان، بلوار قدس" },
      { id: "tech-c-8", fullName: "فاطمه شریفی", phone: "09121001008", address: "تهران، پونک" },
    ],
    suppliers: [
      { id: "tech-s-1", name: "بازرگانی دیجیتال آریا", phone: "02188001122", contactInfo: "تهران، بازار چارسو" },
      { id: "tech-s-2", name: "پخش همراه نوین", phone: "02166778899", contactInfo: "تهران، علاءالدین طبقه همکف" },
    ],
    orders: DEFAULT_ORDERS,
    expenses: [
      { id: "tech-e-1", category: ExpenseCategory.PACKAGING, title: "کارتن و نایلون حباب‌دار", amount: 480000, daysAgo: 20 },
      { id: "tech-e-2", category: ExpenseCategory.ADS, title: "تبلیغات استوری اینستاگرام", amount: 1850000, daysAgo: 14 },
      { id: "tech-e-3", category: ExpenseCategory.SHIPPING, title: "هزینه جمع‌آوری مرسولات پستی", amount: 320000, daysAgo: 7 },
      { id: "tech-e-4", category: ExpenseCategory.OTHER, title: "برچسب حرارتی ارسال", amount: 210000, daysAgo: 3 },
    ],
  });

  // فروشگاه ۲: پوشاک و اکسسوری (پلن PRO)
  await seedShopData({
    shopId: "seed-shop-fashion",
    shopName: "استودیو مد آوین",
    businessType: "پوشاک و اکسسوری",
    planTier: PlanTier.PRO,
    maxProducts: 100000,
    maxMonthlyOrders: 100000,
    ownerId: "seed-owner-fashion",
    ownerEmail: "owner.fashion@modirforoosh.demo",
    ownerName: "نازنین فرهادی",
    demoPassword,
    prefix: "fash",
    categories: [
      { id: "fash-cat-1", name: "تیشرت و هودی" },
      { id: "fash-cat-2", name: "شلوار و جین" },
      { id: "fash-cat-3", name: "اکسسوری" },
    ],
    products: [
      { id: "fash-p-1", categoryId: "fash-cat-1", name: "تیشرت اورسایز نخ‌پنبه", description: "پارچه ۱۰۰٪ پنبه سوپر، چاپ ماندگار", unit: "عدد" },
      { id: "fash-p-2", categoryId: "fash-cat-1", name: "هودی دورس سه‌نخ", description: "داخل کرکی مناسب پاییز و زمستان", unit: "عدد" },
      { id: "fash-p-3", categoryId: "fash-cat-2", name: "شلوار جین بگ", description: "تن‌خور آزاد با دوخت مقاوم", unit: "عدد" },
      { id: "fash-p-4", categoryId: "fash-cat-2", name: "شلوار کتان کارگو", description: "شش‌جیب اسپرت با کش تنظیم مچ", unit: "عدد" },
      { id: "fash-p-5", categoryId: "fash-cat-3", name: "کلاه کپ کتان", description: "سایز قابل تنظیم با قفل فلزی", unit: "عدد" },
      { id: "fash-p-6", categoryId: "fash-cat-3", name: "کیف دوشی مینیمال", description: "چرم مصنوعی باکیفیت و آستر ضدآب", unit: "عدد" },
    ],
    variants: [
      { id: "fash-v-1", productId: "fash-p-1", sku: "FASH-TSH-BLK-M", title: "مشکی - سایز M", attributes: { رنگ: "مشکی", سایز: "M", جنس: "نخ‌پنبه" }, buyPrice: 290000, salePrice: 540000, stock: 22, minStock: 6 },
      { id: "fash-v-2", productId: "fash-p-1", sku: "FASH-TSH-WHT-L", title: "سفید - سایز L", attributes: { رنگ: "سفید", سایز: "L", جنس: "نخ‌پنبه" }, buyPrice: 290000, salePrice: 540000, stock: 3, minStock: 6 },
      { id: "fash-v-3", productId: "fash-p-2", sku: "FASH-HDY-GRY-L", title: "طوسی - سایز L", attributes: { رنگ: "طوسی", سایز: "L", جنس: "دورس سه‌نخ" }, buyPrice: 890000, salePrice: 1480000, stock: 10, minStock: 4 },
      { id: "fash-v-4", productId: "fash-p-2", sku: "FASH-HDY-BLK-XL", title: "مشکی - سایز XL", attributes: { رنگ: "مشکی", سایز: "XL", جنس: "دورس سه‌نخ" }, buyPrice: 890000, salePrice: 1480000, stock: 13, minStock: 4 },
      { id: "fash-v-5", productId: "fash-p-3", sku: "FASH-JN-BLU-32", title: "آبی یخی - ۳۲", attributes: { رنگ: "آبی یخی", سایز: "32", جنس: "جین ضخیم" }, buyPrice: 950000, salePrice: 1650000, stock: 15, minStock: 5 },
      { id: "fash-v-6", productId: "fash-p-3", sku: "FASH-JN-BLK-34", title: "ذغالی - ۳۴", attributes: { رنگ: "ذغالی", سایز: "34", جنس: "جین ضخیم" }, buyPrice: 950000, salePrice: 1650000, stock: 8, minStock: 4 },
      { id: "fash-v-7", productId: "fash-p-4", sku: "FASH-CRG-KHK-M", title: "خاکی - M", attributes: { رنگ: "خاکی", سایز: "M", جنس: "کتان کشی" }, buyPrice: 780000, salePrice: 1320000, stock: 11, minStock: 4 },
      { id: "fash-v-8", productId: "fash-p-4", sku: "FASH-CRG-OLV-L", title: "زیتونی - L", attributes: { رنگ: "زیتونی", سایز: "L", جنس: "کتان کشی" }, buyPrice: 780000, salePrice: 1320000, stock: 2, minStock: 5 },
      { id: "fash-v-9", productId: "fash-p-5", sku: "FASH-CAP-BLK", title: "مشکی کلاسیک", attributes: { رنگ: "مشکی", سایز: "فری‌سایز", جنس: "کتان" }, buyPrice: 160000, salePrice: 320000, stock: 30, minStock: 8 },
      { id: "fash-v-10", productId: "fash-p-5", sku: "FASH-CAP-BEG", title: "کرم بژ", attributes: { رنگ: "کرم", سایز: "فری‌سایز", جنس: "کتان" }, buyPrice: 160000, salePrice: 320000, stock: 18, minStock: 6 },
      { id: "fash-v-11", productId: "fash-p-6", sku: "FASH-BAG-BLK", title: "مشکی", attributes: { رنگ: "مشکی", جنس: "چرم مصنوعی" }, buyPrice: 520000, salePrice: 920000, stock: 14, minStock: 4 },
      { id: "fash-v-12", productId: "fash-p-6", sku: "FASH-BAG-BRN", title: "قهوه‌ای عسلی", attributes: { رنگ: "قهوه‌ای", جنس: "چرم مصنوعی" }, buyPrice: 520000, salePrice: 920000, stock: 9, minStock: 4 },
    ],
    customers: [
      { id: "fash-c-1", fullName: "مهسا امینیان", phone: "09352001001", address: "تهران، سعادت‌آباد" },
      { id: "fash-c-2", fullName: "کیان رستمی", phone: "09352001002", address: "رشت، گلسار" },
      { id: "fash-c-3", fullName: "پریناز سلیمی", phone: "09352001003", address: "تهران، پاسداران" },
      { id: "fash-c-4", fullName: "دانیال عباسی", phone: "09352001004", address: "اصفهان، مرداویج" },
      { id: "fash-c-5", fullName: "ترانه کاظمی", phone: "09352001005", address: "شیراز، عفیف‌آباد" },
      { id: "fash-c-6", fullName: "سینا بابایی", phone: "09352001006", address: "کرج، مهرشهر" },
      { id: "fash-c-7", fullName: "یگانه نوری", phone: "09352001007", address: "مشهد، احمدآباد" },
      { id: "fash-c-8", fullName: "آرمان صادقی", phone: "09352001008", address: "تهران، تهرانپارس" },
    ],
    suppliers: [
      { id: "fash-s-1", name: "تولیدی پوشاک پارس‌مد", phone: "02155667788", contactInfo: "تهران، بازار بزرگ" },
      { id: "fash-s-2", name: "کارگاه دوخت و اکسسوری آرا", phone: "02177889900", contactInfo: "تهران، خیابان بهار" },
    ],
    orders: DEFAULT_ORDERS,
    expenses: [
      { id: "fash-e-1", category: ExpenseCategory.PACKAGING, title: "بگ پارچه‌ای و لیبل برند", amount: 690000, daysAgo: 22 },
      { id: "fash-e-2", category: ExpenseCategory.ADS, title: "کمپین اینفلوئنسر مارکتینگ", amount: 3400000, daysAgo: 15 },
      { id: "fash-e-3", category: ExpenseCategory.RENT, title: "سهم انبار و آماده‌سازی ماهانه", amount: 2500000, daysAgo: 10 },
      { id: "fash-e-4", category: ExpenseCategory.SHIPPING, title: "پیک درون‌شهری ارسال فوری", amount: 460000, daysAgo: 4 },
    ],
  });

  console.log("Seed completed successfully: SUPER_ADMIN + 2 shops (tech FREE, fashion PRO).");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
