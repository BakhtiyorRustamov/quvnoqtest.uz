import type { Metadata } from 'next';
import { CONTACT_TELEGRAM_URL, CONTACT_TELEGRAM_HANDLE } from '@/lib/contact';

export const metadata: Metadata = {
  title: 'Maxfiylik siyosati | Privacy Policy | MoviyDaftar',
  description: 'MoviyDaftar privacy policy, including YouTube and Google API data use.',
  alternates: { canonical: '/privacy' }
};

const email = 'bakhtiyor1chi@gmail.com';
const link = 'font-semibold text-sky-800 underline underline-offset-2';
const sections = [
  {
    title: '1. Xizmat va ma’lumotlar / About the service and information collected',
    uz: 'MoviyDaftar.uz — maktab o‘quvchilari uchun interaktiv darslar, mashqlar, Milliy Sertifikatga tayyorlov testlari va SI yordamchi xizmatidir. Qurilma yoki seans identifikatori, hisob raqami, tanlangan sinf va til, dars va test faolligi, natijalar va foydalanish limitlari saqlanishi mumkin. Ism, telefon va elektron pochta manzili ularni taqdim etganingizda saqlanadi. Telegram orqali kirishda Telegram hisobiga oid ma’lumotlar, ota-ona funksiyasida bog‘langan hisoblar, to‘lovda esa taqdim etilgan to‘lov ma’lumotlari va chek rasmlari qayta ishlanishi mumkin.',
    en: 'MoviyDaftar.uz provides interactive school lessons, practice exercises, mock national certificate tests and an AI tutor. We may collect a device or session identifier, account identifier, selected grade and language, lesson and test activity, scores and usage limits. Name, telephone and email are stored when supplied. Telegram account information may be processed when using Telegram features, linked accounts when using parent features, and payment details and receipt images when submitted for payment verification.'
  },
  {
    title: '2. Maqsad va SI / Purposes and AI features',
    uz: 'Ma’lumotlardan hisobni boshqarish, darslarni moslashtirish, natijalarni saqlash, foydalanish va to‘lovlarni hisoblash, yordam berish, xavfsizlik va xizmatni takomillashtirish uchun foydalanamiz. SI yordamchi uchun savol, suhbat konteksti, til va sinf kabi zarur ma’lumotlar SI xizmatlariga yuboriladi. Ovozli funksiyalarda audio yoki matn ovozni tanish va yaratish xizmatlariga yuborilishi mumkin. Ayrim batafsil SI tushuntirishlari serverda saqlanadi. Maktab mavzusidagi savollar umumiy, qayta yozilgan misollarga aylantirilishi va administrator tekshiruvidan keyin ommaviy ta’lim videosida ishlatilishi mumkin. Shaxsiy hikoyalar yoki shaxsni aniqlovchi ma’lumotlarni e’lon qilish uchun foydalanmaymiz. Savollarga maxfiy ma’lumotlarni kiritmang.',
    en: 'We use information to manage accounts, personalize learning, save progress, meter usage, verify payments, provide support, secure and improve the service. AI queries and relevant conversation context, language and grade are sent to AI providers to produce answers. Voice features may send audio or text to transcription or speech generation services. Some detailed AI explanations are stored on the server. Eligible school questions may be rewritten into generic examples and used in public educational videos after administrator review. Personal stories and identifying details are excluded from publishing. Please do not submit confidential information in prompts.'
  },
  {
    title: '3. Saqlash, texnologiyalar va tahlil / Storage, cookies and analytics',
    uz: 'Hisob, dars natijalari va xizmat yozuvlari server ma’lumotlar bazasida saqlanadi. Brauzer cookie fayllari va mahalliy xotiradan til, kirish seansi, suhbatlar tarixi, chizmalar va xatolar daftarini saqlash uchun foydalaniladi. Tashriflar, dars va mashq ochilishi, kelish manbasi va ixtiyoriy maqsad javoblari bo‘yicha umumlashtirilgan tahlil yuritiladi. Veb hosting tahlili va texnik jurnallar xizmatning ishlashini va xavfsizligini kuzatadi. Mahalliy ma’lumotlarni brauzer sozlamalari orqali o‘chirishingiz mumkin.',
    en: 'Account, progress and service records are stored in a server database. Cookies and browser storage support language preferences, sessions, chat history, drawings and mistake review. Aggregated analytics count visits, lesson and practice openings, referral sources and optional learning-goal answers. Hosting analytics and technical logs support reliability and security. Local browser data can be cleared through browser settings.'
  },
  {
    title: '4. Xizmat ko‘rsatuvchilar / Service providers and sharing',
    uz: 'Xizmatni ishlatish uchun Vercel (hosting va tahlil), Supabase (ma’lumotlar bazasi va fayllar), Groq va Google Gemini (SI va ovoz), Telegram (tegishli funksiyalar), hamda video tayyorlashda GitHub Actions kabi xizmatlardan foydalanamiz. Ushbu xizmatlar o‘z vazifasini bajarish uchun zarur ma’lumotlarni qayta ishlashi mumkin. Ularning serverlari boshqa davlatlarda joylashgan bo‘lishi mumkin. Hisob ma’lumotlari va Google API orqali olingan ma’lumotlar reklama beruvchilarga sotilmaydi. Ommaviy dars izohlari yoki foydalanuvchi tanlagan ommaviy profil ma’lumotlari boshqalarga ko‘rinishi mumkin. Qonuniy talab bo‘lsa, ma’lumot vakolatli organlarga taqdim etilishi mumkin.',
    en: 'We use providers including Vercel (hosting and analytics), Supabase (database and files), Groq and Google Gemini (AI and speech), Telegram for related features, and GitHub Actions for video rendering. They may process the information necessary to provide those services, including on servers outside Uzbekistan. We do not sell account or Google API data to advertisers. Public lesson comments or public profile information may be visible to others. Information may also be disclosed when legally required.'
  },
  {
    title: '5. Bolalar maxfiyligi va xavfsizlik / Children and security',
    uz: 'Xizmat maktab o‘quvchilari uchun mo‘ljallangan. Yosh bolalar ota-onasi yoki vasiyining yo‘l-yo‘rig‘i bilan foydalanishi kerak. Ota-onalar farzandi ma’lumotlarini ko‘rish, tuzatish yoki o‘chirish haqida murojaat qilishi mumkin. Hisoblar va ma’lumotlarni himoyalash uchun kirish nazorati, shifrlangan ulanishlar va cheklangan administrator ruxsatlaridan foydalanamiz. Hech bir tizim mutlaq xavfsiz emas.',
    en: 'The service is intended for school learners. Younger children should use it with parent or guardian guidance. A parent or guardian may contact us to access, correct or delete a child’s information. We use access controls, encrypted connections and restricted administrative access. No system is completely secure.'
  },
  {
    title: '6. Saqlash muddati va huquqlar / Retention and your choices',
    uz: 'Hisob va o‘quv yozuvlari xizmatni taqdim etish, xavfsizlik, hisob-kitob va qonuniy majburiyatlar uchun zarur bo‘lgan muddatda saqlanadi. Ma’lumotlaringizga kirish, ularni tuzatish, nusxasini olish yoki o‘chirish uchun quyidagi aloqa kanallari orqali murojaat qiling. Hisobga egalikni tasdiqlash so‘ralishi mumkin. O‘chirishda qonuniy saqlash majburiyatlari hisobga olinadi. Siyosat o‘zgarsa, ushbu sahifa yangilanadi.',
    en: 'Account and learning records are retained as needed to provide the service, protect security, handle payments and satisfy legal obligations. You can request access, correction, a copy or deletion through the contact options below. We may verify account ownership first. Deletion is subject to applicable retention obligations. Updates to this policy will be published on this page.'
  }
];

export default function PrivacyPage() {
  return <main className="mx-auto max-w-3xl px-5 py-12 leading-relaxed text-ink">
    <a className={link} href="/?home=1">← MoviyDaftar.uz</a>
    <h1 className="mt-6 text-3xl font-black">Maxfiylik siyosati / Privacy Policy</h1>
    <p className="mb-8 mt-2 text-sm text-ink/65">Yangilangan / Updated: 2027-01-02</p>
    {sections.map(s=><section className="mb-7 space-y-3" key={s.title}>
      <h2 className="text-xl font-black">{s.title}</h2>
      <p lang="uz">{s.uz}</p><p lang="en" className="text-ink/80">{s.en}</p>
    </section>)}
    <section id="google" className="mb-7 space-y-4 rounded-2xl border border-sky-200 bg-sky-50 p-5">
      <h2 className="text-xl font-black">7. Google va YouTube API / Google and YouTube API Services</h2>
      <p lang="uz">MoviyDaftar YouTube API Services xizmatidan foydalanadi. Google orqali ruxsat faqat MoviyDaftar administratoriga tegishli YouTube kanalini ulash uchun so‘raladi. O‘quvchilardan YouTube kanaliga ruxsat so‘ralmaydi. YouTube kanalining identifikatori va nomi tekshiriladi, video identifikatorlari hamda yuklash va ko‘rinish holati olinadi. Administrator tasdiqlagan dars videosi, sarlavhasi va tavsifi YouTube kanaliga yuboriladi. Ruxsat tokenlari serverda shifrlangan holda saqlanadi va qayta kirishni talab qilmasdan yuklash hamda holatni tekshirishda ishlatiladi. Google parolini so‘ramaymiz yoki saqlamaymiz.</p>
      <p lang="en">MoviyDaftar uses YouTube API Services. Only an administrator authorizes the MoviyDaftar YouTube channel. Learners are not asked for YouTube permissions. We request <code>youtube.upload</code> to upload administrator-approved educational videos and their titles, descriptions and audience settings, and <code>youtube.readonly</code> to confirm the channel identity and check video upload and visibility status. We store encrypted authorization credentials and refresh tokens on the server and retain publishing records, including video identifiers and status, to track uploads and prevent duplicates. We do not collect Google passwords.</p>
      <p lang="en">Google API data is used only to provide these publishing and status features. It is not used for targeted advertising, sold, transferred to data brokers, or used to train AI models. Access is restricted to authorized administrators and service infrastructure needed to perform the integration. Google API data is not shared with AI providers. MoviyDaftar's use and transfer of information received from Google APIs adheres to the <a className={link} href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including its Limited Use requirements. See also the <a className={link} href="https://policies.google.com/privacy">Google Privacy Policy</a>.</p>
      <p lang="uz">Google API ma’lumotlari faqat nashr qilish va holatni tekshirish uchun ishlatiladi. Ular reklama, sotish yoki SI modelini o‘qitish uchun ishlatilmaydi. Google API Services User Data Policy va Limited Use talablariga amal qilamiz.</p>
      <p lang="en">To stop publishing, use Disconnect in the video admin panel. This deletes the stored local connection. You can also revoke Google authorization directly through <a className={link} href="https://security.google.com/settings/security/permissions">Google Account permissions</a>. To request deletion or export of related stored API data, email the support address below. Revoking access does not remove videos already published on your YouTube channel.</p>
      <p lang="uz">Yuklashni to‘xtatish uchun video admin panelida Disconnect tugmasini bosing. Google hisobidagi ruxsatni <a className={link} href="https://security.google.com/settings/security/permissions">Google ruxsatlari sahifasida</a> ham bekor qilishingiz mumkin. Saqlangan API ma’lumotlarini o‘chirish yoki nusxasini olish bo‘yicha quyidagi manzilga yozing. Ruxsatni bekor qilish avval YouTube kanalida chop etilgan videolarni avtomatik o‘chirmaydi.</p>
    </section>
    <section className="space-y-2 border-t border-ink/15 pt-6">
      <h2 className="text-xl font-black">Aloqa / Privacy contact</h2>
      <p>MoviyDaftar.uz — <a className={link} href={'mailto:'+email}>{email}</a></p>
      <p>Telegram: <a className={link} href={CONTACT_TELEGRAM_URL}>{CONTACT_TELEGRAM_HANDLE}</a></p>
      <p><a className={link} href="/terms">Foydalanish shartlari / Terms of Service</a></p>
    </section>
  </main>;
}
