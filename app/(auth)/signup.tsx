import { SignupScreen } from '@/features/signup/SignupScreen';

// Centre sign up (SaaS unit M1b). Not redirected when signed in: the owner
// who has just made a centre stays here to see the done screen.
export default function SignupRoute() {
  return <SignupScreen />;
}
