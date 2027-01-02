import type { Metadata } from 'next';
import { CONTACT_TELEGRAM_URL, CONTACT_TELEGRAM_HANDLE } from '@/lib/contact';

export const metadata: Metadata = {
  title: 'Foydalanish shartlari | Terms of Service | MoviyDaftar',
  description: 'MoviyDaftar.uz terms of service and educational use.',
  alternates: { canonical: '/terms' }
};
const link = 'font-semibold text-sky-800 underline underline-offset-2';
export default function TermsPage() {
  return <main className="mx-auto max-w-3xl space-y-6 px-5 py-12 leading-relaxed text-ink">
    <a className={link} href="/?home=1">← MoviyDaftar.uz</a>
    <h1 className="text-3xl font-black">Foydalanish shartlari / Terms of Service</h1>
    <p className="text-sm text-ink/65">Yangilangan / Updated: 2027-01-02</p>
    <section className="space-y-2"><h2 className="text-xl font-black">1. Ta’lim xizmati / Educational service</h2>
      <p>MoviyDaftar maktab darslari, interaktiv mashqlar, sinov testlari va SI yordamchisini taklif etadi. Sinov testlari rasmiy imtihon emas. SI xato qilishi mumkin, muhim javoblarni darslik yoki o‘qituvchi yordamida tekshiring.</p>
      <p>MoviyDaftar provides school lessons, interactive exercises, mock tests and AI tutoring. Mock tests are not official examinations and AI answers may be inaccurate. Verify important answers with a textbook or teacher.</p>
    </section>
    <section className="space-y-2"><h2 className="text-xl font-black">2. Hisob va foydalanish / Accounts and acceptable use</h2>
      <p>Hisobingizni himoya qiling. Yosh bolalar ota-onasi yoki vasiyining yo‘l-yo‘rig‘i bilan foydalanishi kerak. Haqorat, tahdid, spam, boshqalarning shaxsiy ma’lumotlarini oshkor qilish, xavfsizlikni buzish va noqonuniy foydalanish taqiqlanadi.</p>
      <p>Keep your account secure. Younger children should use the service with parent or guardian guidance. Harassment, threats, spam, disclosure of others' personal information, security abuse and unlawful use are prohibited.</p>
    </section>
    <section className="space-y-2"><h2 className="text-xl font-black">3. Tariflar / Plans and payments</h2>
      <p>Bepul va pullik imkoniyatlar, limitlar va narxlar xizmatda ko‘rsatiladi. To‘lov yoki hisob bo‘yicha savollaringiz bo‘lsa, yordam xizmatiga murojaat qiling.</p>
      <p>Free and paid features, limits and prices are displayed in the service. Contact support about payments or account issues.</p>
    </section>
    <section className="space-y-2"><h2 className="text-xl font-black">4. Materiallar va nashr / Materials and publishing</h2>
      <p>Ta’lim materiallaridan shaxsiy o‘qish uchun foydalanishingiz mumkin. O‘zingiz yuborishga haqli bo‘lgan materiallargina taqdim eting. Ommaviy joylashtiriladigan izohlar va tasdiqlangan umumiy o‘quv videolari boshqalarga ko‘rinishi mumkin. Xizmatning video nashr qilish funksiyasi administratorga mo‘ljallangan.</p>
      <p>Use educational materials for personal learning and submit only content you have the right to share. Public comments and approved generic educational videos may be visible to others. Video publishing is an administrator-only feature.</p>
    </section>
    <section className="space-y-2"><h2 className="text-xl font-black">5. YouTube va maxfiylik / YouTube and privacy</h2>
      <p>YouTube API xizmatidan foydalanishda <a className={link} href="https://www.youtube.com/t/terms">YouTube foydalanish shartlari</a> ham amal qiladi. Ma’lumotlarni qayta ishlash haqida <a className={link} href="/privacy">Maxfiylik siyosati</a>da o‘qing.</p>
      <p>By using MoviyDaftar's YouTube API integration, you agree to be bound by the <a className={link} href="https://www.youtube.com/t/terms">YouTube Terms of Service</a>. See our <a className={link} href="/privacy">Privacy Policy</a> for information about data use and user controls.</p>
    </section>
    <section className="space-y-2"><h2 className="text-xl font-black">6. Aloqa / Contact</h2>
      <p>Questions about the service or these terms / Savollar uchun: <a className={link} href="mailto:bakhtiyor1chi@gmail.com">bakhtiyor1chi@gmail.com</a> · <a className={link} href={CONTACT_TELEGRAM_URL}>{CONTACT_TELEGRAM_HANDLE}</a></p>
    </section>
  </main>;
}
