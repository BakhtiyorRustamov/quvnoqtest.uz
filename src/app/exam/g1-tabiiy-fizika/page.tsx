import ExamPlayer from '@/components/exam/ExamPlayer';

/** "Milliy sertifikatga tayyorlanish: Fizika" — grade-1 natural-science
 *  practice exam (30 Q, 45 min); a fresh random subset on every attempt. */
export const dynamic = 'force-dynamic';

export default async function G1TabiiyFizikaExamPage() {
  // Paywall: practice exams require an active subscription.
  return <ExamPlayer variant="fizika" />;
}
