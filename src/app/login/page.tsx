import { AuthForm } from "@/components/auth-form";
import { getEnabledSocialProviders } from "@/lib/social";

export default function LoginPage() {
  return <AuthForm mode="login" socialProviders={getEnabledSocialProviders()} />;
}
