'use client';

import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useOnboardingStore } from '@/stores/onboarding-store';
import { calculateBMR, calculateTDEE } from '@/utils/metabolism';
import { OnboardingLegal } from '@/components/onboarding-legal';
import { OnboardingProfile } from '@/components/onboarding-profile';
import { OnboardingDiet } from '@/components/onboarding-diet';
import { OnboardingGoals } from '@/components/onboarding-goals';
import { OnboardingTracking } from '@/components/onboarding-tracking';

const STEPS = [
  { label: 'Rechtliches', component: OnboardingLegal },
  { label: 'Stammdaten', component: OnboardingProfile },
  { label: 'Ernährung', component: OnboardingDiet },
  { label: 'Ziele', component: OnboardingGoals },
  { label: 'Tracking', component: OnboardingTracking },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { currentStep, setStep, formData, reset } = useOnboardingStore();

  const StepComponent = STEPS[currentStep - 1].component;

  function handleNext() {
    if (currentStep < STEPS.length) {
      setStep(currentStep + 1);
    }
  }

  function handleBack() {
    if (currentStep > 1) {
      setStep(currentStep - 1);
    }
  }

  async function handleFinish() {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const d = formData;
    const bmr = calculateBMR({
      weight_kg: d.weight_kg!,
      height_cm: d.height_cm!,
      age: d.age!,
      gender: d.gender!,
    });
    const tdee = calculateTDEE({ bmr, activity_level_pal: d.activity_level_pal! });

    await supabase.from('users').insert({
      id: user.id,
      age: d.age,
      gender: d.gender,
      height_cm: d.height_cm,
      weight_kg: d.weight_kg,
      activity_level_pal: d.activity_level_pal,
      diet_type: d.diet_type ?? null,
      allergies_exclusions: d.allergies_exclusions ?? [],
      primary_goals: d.primary_goals ?? [],
      current_challenges: d.current_challenges ?? [],
      tracking_trigger_preference: d.tracking_trigger_preference ?? { type: 'event_based', minutes: 60 },
      current_supplements: d.current_supplements ?? [],
      liability_accepted: d.liability_accepted ?? false,
      privacy_accepted: d.privacy_accepted ?? false,
      bmr_kcal: bmr,
      tdee_kcal: tdee,
    });

    reset();
    router.push('/dashboard');
    router.refresh();
  }

  return (
    <div className="flex min-h-screen flex-col items-center bg-gray-50 px-4 py-8">
      <div className="w-full max-w-lg">
        {/* Progress */}
        <div className="mb-8">
          <p className="mb-2 text-center text-sm text-gray-500">Schritt {currentStep} von {STEPS.length}</p>
          <div className="flex gap-1">
            {STEPS.map((_, i) => (
              <div key={i} className={`h-2 flex-1 rounded-full ${i < currentStep ? 'bg-emerald-500' : 'bg-gray-200'}`} />
            ))}
          </div>
          <p className="mt-2 text-center text-lg font-semibold text-gray-700">{STEPS[currentStep - 1].label}</p>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-lg">
          <StepComponent
            onNext={handleNext}
            onBack={handleBack}
            onFinish={handleFinish}
            isLast={currentStep === STEPS.length}
            isFirst={currentStep === 1}
          />
        </div>
      </div>
    </div>
  );
}
