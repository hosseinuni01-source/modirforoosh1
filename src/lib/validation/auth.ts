import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("فرمت ایمیل معتبر نیست."),
  password: z.string().min(1, "رمز عبور را وارد کنید."),
});

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "نام و نام خانوادگی باید حداقل ۲ کاراکتر باشد.")
    .max(100, "نام و نام خانوادگی بیش از حد طولانی است."),
  email: z.string().trim().toLowerCase().email("فرمت ایمیل معتبر نیست."),
  password: z
    .string()
    .min(8, "رمز عبور باید حداقل ۸ کاراکتر باشد.")
    .max(128, "رمز عبور بیش از حد طولانی است."),
  shopName: z
    .string()
    .trim()
    .min(2, "نام فروشگاه باید حداقل ۲ کاراکتر باشد.")
    .max(100, "نام فروشگاه بیش از حد طولانی است."),
  businessType: z
    .string()
    .trim()
    .max(80, "نوع کسب‌وکار بیش از حد طولانی است.")
    .optional(),
});

export function getFirstZodError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "اطلاعات وارد شده معتبر نیست.";
}
