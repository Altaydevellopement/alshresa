import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Link } from "react-router-dom";
interface LoginFormProps {
  email: string;
  setEmail: (email: string) => void;
  password: string;
  setPassword: (password: string) => void;
  isLoading: boolean;
  error: string | null;
  onSubmit: (e: React.FormEvent) => void;
}
export const LoginForm = ({
  email,
  setEmail,
  password,
  setPassword,
  isLoading,
  error,
  onSubmit
}: LoginFormProps) => {
  return <>
      {error && <Alert variant="destructive" className="mb-4">
          <AlertDescription className="text-destructive-foreground">{error}</AlertDescription>
        </Alert>}
      
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="next" placeholder="exemple@email.com" value={email} onChange={e => setEmail(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Mot de passe</Label>
          <PasswordInput id="password" autoComplete="current-password" enterKeyHint="go" value={password} onChange={e => setPassword(e.target.value)} required />
        </div>
        <Button type="submit" size="lg" loading={isLoading} className="w-full">
          {isLoading ? "Connexion..." : "Se connecter"}
        </Button>
        <div className="text-center text-sm">
          <Link to="/register" className="font-semibold text-primary hover:underline">
            Créer un compte
          </Link>
          <span className="text-muted-foreground"> • </span>
          <Link to="/forgot-password" className="font-semibold text-primary hover:underline">
            Mot de passe oublié
          </Link>
        </div>
      </form>
    </>;
};