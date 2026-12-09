"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, User as UserIcon, UserPlus } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import {
  loginAction,
  setupOwnerAccountAction,
  updateCredentialsAction,
} from "@/actions/auth-actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import {
  loginSchema,
  setupAccountSchema,
  updateCredentialsSchema,
} from "@/lib/validations/schemas";

type LoginValues = z.infer<typeof loginSchema>;
type SetupValues = z.infer<typeof setupAccountSchema>;
type ChangeValues = z.infer<typeof updateCredentialsSchema>;

interface LoginFormProps {
  initialNeedsSetup: boolean;
  existingUser?: { name: string; identifier: string } | null;
}

export function LoginForm({ initialNeedsSetup, existingUser }: LoginFormProps) {
  const router = useRouter();
  const [needsSetup, setNeedsSetup] = React.useState(initialNeedsSetup);
  const [changingCredentials, setChangingCredentials] = React.useState(false);

  const setupForm = useForm<SetupValues>({
    resolver: zodResolver(setupAccountSchema),
    defaultValues: {
      name: "",
      identifier: "",
      password: "",
      confirmPassword: "",
    },
  });

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "" },
  });

  const changeForm = useForm<ChangeValues>({
    resolver: zodResolver(updateCredentialsSchema),
    defaultValues: {
      name: existingUser?.name ?? "",
      identifier: existingUser?.identifier ?? "",
      newPassword: "",
      confirmNewPassword: "",
    },
  });

  const onChangeSubmit = async (values: ChangeValues) => {
    const res = await updateCredentialsAction(values);
    if (!res.ok) {
      toast.error("Update failed", { description: res.error });
      return;
    }
    toast.success("ID & password updated! Please sign in.");
    loginForm.setValue("identifier", values.identifier);
    loginForm.setValue("password", "");
    changeForm.reset({
      name: values.name,
      identifier: values.identifier,
      newPassword: "",
      confirmNewPassword: "",
    });
    setChangingCredentials(false);
    router.refresh();
  };

  const onSetupSubmit = async (values: SetupValues) => {
    const res = await setupOwnerAccountAction(values);
    if (!res.ok) {
      toast.error("Setup failed", { description: res.error });
      return;
    }

    toast.success("Account created! Please sign in with your ID and password.");
    loginForm.setValue("identifier", values.identifier);
    loginForm.setValue("password", "");
    setNeedsSetup(false);
    router.refresh();
  };

  const onLoginSubmit = async (values: LoginValues) => {
    const res = await loginAction(values);
    if (!res.ok) {
      toast.error("Sign in failed", { description: res.error });
      return;
    }
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("maleehouse_recurring_popup_pending", "1");
      window.sessionStorage.removeItem(
        "maleehouse_recurring_popup_dismissed"
      );
    }
    toast.success("Welcome to MaleeHouse TaskHub");
    router.push("/dashboard");
    router.refresh();
  };

  return (
    <Card className="glass-card w-full max-w-md">
      <CardHeader className="space-y-3 text-center">
        <div className="mx-auto flex justify-center">
          <Image
            src="/logo.png"
            alt="Malee House — We Build Trust With Quality & Service"
            width={240}
            height={95}
            className="h-auto w-56 rounded-xl object-contain dark:bg-white/95 dark:px-3 dark:py-2"
            priority
          />
        </div>
        <CardTitle className="text-2xl font-bold">MaleeHouse TaskHub</CardTitle>
        <CardDescription>
          {needsSetup
            ? "First-Time Setup — Create Your Offline Account"
            : changingCredentials
              ? "Update Your User ID or Password"
              : "Sign In to Your Workspace"}
        </CardDescription>
      </CardHeader>

      <CardContent>
        {needsSetup ? (
          <form
            onSubmit={setupForm.handleSubmit(onSetupSubmit)}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="setup-name">Full Name</Label>
              <div className="relative">
                <UserPlus className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="setup-name"
                  placeholder="Enter your name"
                  className="pl-9"
                  {...setupForm.register("name")}
                />
              </div>
              {setupForm.formState.errors.name && (
                <p className="text-xs text-destructive">
                  {setupForm.formState.errors.name.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="setup-id">User ID / Email</Label>
              <div className="relative">
                <UserIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="setup-id"
                  placeholder="Create a User ID or email"
                  className="pl-9"
                  {...setupForm.register("identifier")}
                />
              </div>
              {setupForm.formState.errors.identifier && (
                <p className="text-xs text-destructive">
                  {setupForm.formState.errors.identifier.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="setup-password">Password</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-muted-foreground" />
                <PasswordInput
                  id="setup-password"
                  placeholder="Create password"
                  className="pl-9"
                  {...setupForm.register("password")}
                />
              </div>
              {setupForm.formState.errors.password && (
                <p className="text-xs text-destructive">
                  {setupForm.formState.errors.password.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="setup-confirm">Confirm Password</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-muted-foreground" />
                <PasswordInput
                  id="setup-confirm"
                  placeholder="Re-enter password"
                  className="pl-9"
                  {...setupForm.register("confirmPassword")}
                />
              </div>
              {setupForm.formState.errors.confirmPassword && (
                <p className="text-xs text-destructive">
                  {setupForm.formState.errors.confirmPassword.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={setupForm.formState.isSubmitting}
            >
              {setupForm.formState.isSubmitting
                ? "Creating Account..."
                : "Create ID & Password"}
            </Button>
          </form>
        ) : changingCredentials ? (
          <form
            onSubmit={changeForm.handleSubmit(onChangeSubmit)}
            className="space-y-3.5"
          >
            <div className="space-y-1.5">
              <Label htmlFor="chg-name">Full Name</Label>
              <Input
                id="chg-name"
                placeholder="Your name"
                {...changeForm.register("name")}
              />
              {changeForm.formState.errors.name && (
                <p className="text-xs text-destructive">
                  {changeForm.formState.errors.name.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="chg-id">New User ID / Email</Label>
              <Input
                id="chg-id"
                placeholder="Enter new User ID or email"
                {...changeForm.register("identifier")}
              />
              {changeForm.formState.errors.identifier && (
                <p className="text-xs text-destructive">
                  {changeForm.formState.errors.identifier.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="chg-new-pass">New Password (optional)</Label>
              <PasswordInput
                id="chg-new-pass"
                placeholder="Leave blank to keep current"
                {...changeForm.register("newPassword")}
              />
              {changeForm.formState.errors.newPassword && (
                <p className="text-xs text-destructive">
                  {changeForm.formState.errors.newPassword.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="chg-confirm-pass">Confirm New Password</Label>
              <PasswordInput
                id="chg-confirm-pass"
                placeholder="Re-enter new password"
                {...changeForm.register("confirmNewPassword")}
              />
              {changeForm.formState.errors.confirmNewPassword && (
                <p className="text-xs text-destructive">
                  {changeForm.formState.errors.confirmNewPassword.message}
                </p>
              )}
            </div>

            <div className="flex gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setChangingCredentials(false)}
              >
                Back to Sign In
              </Button>
              <Button
                type="submit"
                className="flex-1"
                disabled={changeForm.formState.isSubmitting}
              >
                {changeForm.formState.isSubmitting ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={loginForm.handleSubmit(onLoginSubmit)}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="login-id">User ID / Email</Label>
              <div className="relative">
                <UserIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="login-id"
                  placeholder="Enter your User ID or email"
                  className="pl-9"
                  {...loginForm.register("identifier")}
                />
              </div>
              {loginForm.formState.errors.identifier && (
                <p className="text-xs text-destructive">
                  {loginForm.formState.errors.identifier.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password">Password</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-muted-foreground" />
                <PasswordInput
                  id="login-password"
                  placeholder="••••••••"
                  className="pl-9"
                  {...loginForm.register("password")}
                />
              </div>
              {loginForm.formState.errors.password && (
                <p className="text-xs text-destructive">
                  {loginForm.formState.errors.password.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={loginForm.formState.isSubmitting}
            >
              {loginForm.formState.isSubmitting ? "Signing in..." : "Sign In"}
            </Button>

            <div className="text-center">
              <button
                type="button"
                onClick={() => setChangingCredentials(true)}
                className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline cursor-pointer"
              >
                Change User ID or Password
              </button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
