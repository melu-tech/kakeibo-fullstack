import { AuthForm } from "@/components/auth-form";
import { getEnabledSocialProviders } from "@/lib/social";

export default function SignupPage() {
  return (
    <AuthForm mode="signup" socialProviders={getEnabledSocialProviders()} />
  );
}
