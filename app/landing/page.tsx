import LandingExperience from '@/components/LandingExperience';

type LandingPageProps = {
  searchParams?: Promise<{
    gender?: string;
  }>;
};

export default async function LandingPage({ searchParams }: LandingPageProps) {
  const resolvedSearchParams = await searchParams;
  const gender = resolvedSearchParams?.gender === 'men' ? 'men' : 'women';

  return <LandingExperience initialGender={gender} />;
}