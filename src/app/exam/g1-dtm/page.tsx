import ExamPlayer from '@/components/exam/ExamPlayer';

/** "DTM ga tayyorgarlik" — grade-1 practice exam in DTM style (30 Q, 60 min).
 *  Values are regenerated client-side on every attempt. */
export const dynamic = 'force-dynamic';

export default async function G1DtmExamPage() {
  // Paywall: practice exams require an active subscription.
  return <ExamPlayer variant="dtm" />;
}
