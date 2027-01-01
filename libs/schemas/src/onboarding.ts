import { z } from 'zod';

/** Steps of the assistant of the first use, in order. The last one shows the result. */
export const onboardingStepSchema = z.enum(['situation', 'right', 'contracts', 'absences', 'done']);
export type OnboardingStep = z.infer<typeof onboardingStepSchema>;

/** Where the rights of someone stand when they start to use the application. */
export const onboardingSituationSchema = z.enum(['current', 'general', 'first', 'ended']);
export type OnboardingSituation = z.infer<typeof onboardingSituationSchema>;

export const onboardingTradeSchema = z.enum(['10', '8', 'both']);
export type OnboardingTrade = z.infer<typeof onboardingTradeSchema>;

/** Body of `PUT /api/onboarding`, and its response. */
export const onboardingSchema = z.object({
  /** First step that is still to be done. The steps themselves save what they ask for. */
  step: onboardingStepSchema,
  /** Null until it is answered. */
  situation: onboardingSituationSchema.nullable(),
  /** Annexes that fill in the first contracts. */
  trade: onboardingTradeSchema.nullable(),
});
export type Onboarding = z.infer<typeof onboardingSchema>;

/** Response of `GET /api/onboarding`. Null until the assistant is opened, then left or continued. */
export const onboardingStateSchema = z.object({ onboarding: onboardingSchema.nullable() });
export type OnboardingState = z.infer<typeof onboardingStateSchema>;
