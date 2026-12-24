import { z } from "zod";

export const orderChannelValues = [
  "INSTAGRAM",
  "WHATSAPP",
  "TELEGRAM",
  "WEB",
  "MANUAL",
] as const;

export const paymentStatusValues = [
  "UNPAID",
  "PARTIAL",
  "PAID",
  "REFUNDED",
] as const;

export const fulfillmentStatusValues = [
  "NEW",
  "PREPARING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
] as const;

export const expenseCategoryValues = [
  "PACKAGING",
  "SHIPPING",
  "ADS",
  "RENT",
  "SALARY",
  "OTHER",
] as const;

export const createOrderSchema = z.object({
  customerId: z.string().trim().optional(),
  newCustomer: z
    .object({
      fullName: z.string().trim().min(2, "نام مشتری حداقل ۲ کاراکتر است.").max(100),
      phone: z.string().trim().max(30).optional(),
      address: z.string().trim().max(300).optional(),
    })
    .optional(),
  channel: z.enum(orderChannelValues).default("MANUAL"),
  paymentStatus: z.enum(paymentStatusValues).default("PAID"),
  paidAmount: z.coerce.number().int().min(0).optional(),
  paymentMethod: z.string().trim().max(60).optional(),
  paymentReference: z.string().trim().max(100).optional(),
  shippingFee: z.coerce.number().int().min(0).default(0),
  discountAmount: z.coerce.number().int().min(0).default(0),
  notes: z.string().trim().max(500).optional(),
  items: z
    .array(
      z.object({
        variantId: z.string().trim().min(1),
        quantity: z.coerce.number().int().min(1, "تعداد هر قلم باید حداقل ۱ باشد."),
      })
    )
    .min(1, "حداقل یک کالا برای ثبت سفارش انتخاب کنید."),
});

export const updateOrderSchema = z.object({
  paymentStatus: z.enum(paymentStatusValues).optional(),
  paidAmount: z.coerce.number().int().min(0).optional(),
  paymentMethod: z.string().trim().max(60).optional().nullable(),
  paymentReference: z.string().trim().max(100).optional().nullable(),
  fulfillmentStatus: z.enum(fulfillmentStatusValues).optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const createPurchaseOrderSchema = z.object({
  supplierId: z.string().trim().min(1, "تأمین‌کننده را انتخاب کنید."),
  extraCost: z.coerce.number().int().min(0).default(0),
  notes: z.string().trim().max(400).optional(),
  receiveNow: z.boolean().default(false),
  items: z
    .array(
      z.object({
        variantId: z.string().trim().min(1),
        quantity: z.coerce.number().int().min(1),
        unitCost: z.coerce.number().int().min(0),
      })
    )
    .min(1, "حداقل یک قلم کالا وارد کنید."),
});

export const expenseSchema = z.object({
  category: z.enum(expenseCategoryValues),
  title: z.string().trim().min(2, "عنوان هزینه الزامی است.").max(120),
  amount: z.coerce.number().int().min(1, "مبلغ هزینه باید بزرگ‌تر از صفر باشد."),
  incurredAt: z.string().optional(),
  notes: z.string().trim().max(400).optional(),
});

export const webhookOrderSchema = z.object({
  source: z.enum(orderChannelValues).default("WEB"),
  externalEventId: z.string().trim().min(2, "شناسه رویداد (externalEventId) الزامی است.").max(120),
  customer: z.object({
    fullName: z.string().trim().min(2).max(100),
    phone: z.string().trim().max(30).optional(),
    address: z.string().trim().max(300).optional(),
  }),
  paymentStatus: z.enum(paymentStatusValues).default("PAID"),
  paymentMethod: z.string().trim().max(60).optional(),
  paymentReference: z.string().trim().max(100).optional(),
  shippingFee: z.coerce.number().int().min(0).default(0),
  discountAmount: z.coerce.number().int().min(0).default(0),
  notes: z.string().trim().max(500).optional(),
  items: z
    .array(
      z.object({
        sku: z.string().trim().min(1),
        quantity: z.coerce.number().int().min(1),
      })
    )
    .min(1),
});
