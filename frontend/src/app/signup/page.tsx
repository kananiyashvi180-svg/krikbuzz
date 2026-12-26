"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AuthForm } from "../../components/AuthForm";
import { useAuth } from "../../context/AuthContext";

export default function SignupPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace("/profile");
    }
  }, [loading, user, router]);

  if (loading) {
    return <div className="h-96 rounded-3xl pp-card animate-pulse max-w-md mx-auto mt-6" />;
  }

  return (
    <div className="py-4 sm:py-8">
      <AuthForm initialMode="signup" redirectOnSuccess="/profile" />
    </div>
  );
}
