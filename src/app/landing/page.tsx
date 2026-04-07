import Hero from '@/components/landing/Hero';
import ShowcaseCards from '@/components/landing/ShowcaseCards';
import FeaturePipeline from '@/components/landing/FeaturePipeline';
import FeaturesGrid from '@/components/landing/FeaturesGrid';
import SocialProof from '@/components/landing/SocialProof';
import Pricing from '@/components/landing/Pricing';
import WaitlistCTA from '@/components/landing/WaitlistCTA';
import Footer from '@/components/landing/Footer';

export default function LandingPage() {
  return (
    <>
      <Hero />
      <ShowcaseCards />
      <FeaturesGrid />
      <FeaturePipeline />
      <SocialProof />
      <Pricing />
      <WaitlistCTA />
      <Footer />
    </>
  );
}
