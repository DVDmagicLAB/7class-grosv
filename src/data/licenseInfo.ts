export const LICENSE_INFO = {
  appName: 'Громадянський компас · 7 клас',
  shortAppName: 'Громадянський компас',
  fullTitle: 'Діагностична семестрова робота за І семестр · Громадянська освіта, 7 клас',
  semesterLabel: 'І семестр · 2026/2027 н.р. · § 1–7',
  ownerName: 'Освітній проєкт «Історичний хронотоп»',
  authorShortName: 'Давиденко Д. В.',
  /** Внутрішній email адміністратора виключно для RBAC (ніде не показується в інтерфейсі) */
  adminEmail: 'dvdaydenko@gmail.com',
  shortFooterNotice: '© 2026 Освітній проєкт «Історичний хронотоп» · Давиденко Д. В. Усі права захищено.',
  protocolNotice: '© 2026 Освітній проєкт «Історичний хронотоп» · Давиденко Д. В. · Громадянська освіта, 7 клас (І семестр, § 1–7). Усі права захищено.',
  /** Конфіденційність ключів для учнів за замовчуванням */
  showKeysToStudent: false,
} as const;

export function isTeacherAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === LICENSE_INFO.adminEmail.toLowerCase();
}
