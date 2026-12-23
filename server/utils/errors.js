// خطأ معروف يُعرض رسالته للمستخدم. أي خطأ آخر يُخفى خلف رسالة عامة.
export class AppError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
    this.expose = true;
  }
}
export const forbidden = (m = 'غير مسموح لك بهذا الإجراء') => new AppError('forbidden', m, 403);
export const notFound = (m = 'العنصر غير موجود') => new AppError('not_found', m, 404);
export const unauthorized = (m = 'يجب تسجيل الدخول أولًا') => new AppError('unauthorized', m, 401);
