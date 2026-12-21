import LeaderboardPage from '@/components/dashboard/LeaderboardPage';

export const metadata = {
  title: 'Oʻquvchilar reytingi',
  description: 'MoviyDaftar darslari va testlarida eng yuqori natijaga erishgan oʻquvchilar reytingi.',
  alternates: { canonical: '/leaderboard' }
};

export const dynamic = 'force-dynamic';

export default function Page() {
  return <LeaderboardPage />;
}
