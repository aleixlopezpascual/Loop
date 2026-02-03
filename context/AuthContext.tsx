import React, { createContext, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../services/supabase";
import { UserAccount, UserRole } from "../types";

type AuthContextValue = {
  user: User | null;
  profile: UserAccount | null;
  role: UserRole | null;
  loading: boolean;
  signUp: (params: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
  }) => Promise<void>;
  signIn: (params: { email: string; password: string }) => Promise<void>;
  signOutUser: () => Promise<void>;
  updateProfile: (updates: { name?: string; email?: string }) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthContextValue>({} as AuthContextValue);

type UserRow = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string | null;
  created_at: number;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserAccount | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = async (currentUser: User) => {
    if (!supabase) {
      setProfile(null);
      setRole(null);
      return;
    }
    const { data, error } = await supabase
      .from("users")
      .select("*")
      .eq("id", currentUser.id)
      .single();
    if (!error && data) {
      const mapped: UserAccount = {
        id: data.id,
        name: data.name,
        email: data.email,
        role: data.role,
        avatar: data.avatar ?? null,
        createdAt: data.created_at,
      };
      setProfile(mapped);
      setRole(mapped.role);
      return;
    }

    const metadata = currentUser.user_metadata as { role?: UserRole; name?: string } | undefined;
    const fallbackRole = metadata?.role;
    if (!fallbackRole) {
      setProfile(null);
      setRole(null);
      return;
    }

    const fallbackProfile: UserAccount = {
      id: currentUser.id,
      name: metadata?.name || currentUser.email || "New User",
      email: currentUser.email || "",
      role: fallbackRole,
      avatar: null,
      createdAt: Date.now(),
    };
    const { error: insertError } = await supabase.from("users").insert({
      id: fallbackProfile.id,
      name: fallbackProfile.name,
      email: fallbackProfile.email,
      role: fallbackProfile.role,
      avatar: fallbackProfile.avatar,
      created_at: fallbackProfile.createdAt,
    });
    if (insertError) {
      setProfile(null);
      setRole(null);
      return;
    }
    setProfile(fallbackProfile);
    setRole(fallbackProfile.role);
  };

  const PROFILE_LOAD_TIMEOUT_MS = 12_000;

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    const { data } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setRole(null);
        setLoading(false);
        return;
      }
      try {
        await Promise.race([
          loadProfile(nextUser),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("Profile load timeout")), PROFILE_LOAD_TIMEOUT_MS)
          ),
        ]);
      } catch (err) {
        const meta = nextUser.user_metadata as { role?: UserRole; name?: string } | undefined;
        if (meta?.role) {
          setProfile({
            id: nextUser.id,
            name: (meta as { name?: string }).name || nextUser.email || "User",
            email: nextUser.email ?? "",
            role: meta.role,
            avatar: null,
            createdAt: Date.now(),
          });
          setRole(meta.role);
        } else {
          setProfile(null);
          setRole(null);
        }
      } finally {
        setLoading(false);
      }
    });

    return () => {
      data.subscription.unsubscribe();
    };
  }, []);

  const signUp: AuthContextValue["signUp"] = async ({ name, email, password, role }) => {
    if (!supabase) return;
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          role,
          name,
        },
      },
    });
    if (error || !data.user) {
      throw error ?? new Error("Supabase sign up failed");
    }
    const newProfile: UserAccount = {
      id: data.user.id,
      name,
      email,
      role,
      avatar: null,
      createdAt: Date.now(),
    };
    const { error: insertError } = await supabase.from("users").insert({
      id: newProfile.id,
      name: newProfile.name,
      email: newProfile.email,
      role: newProfile.role,
      avatar: newProfile.avatar,
      created_at: newProfile.createdAt,
    });
    if (insertError) {
      throw insertError;
    }
    setUser(data.user);
    setProfile(newProfile);
    setRole(role);
  };

  const signIn: AuthContextValue["signIn"] = async ({ email, password }) => {
    if (!supabase) return;
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      throw error ?? new Error("Supabase sign in failed");
    }
    setUser(data.user);
    // Use same timeout as listener so login button doesn't hang; fallback to metadata if profile load fails
    try {
      await Promise.race([
        loadProfile(data.user),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Profile load timeout")), PROFILE_LOAD_TIMEOUT_MS)
        ),
      ]);
    } catch {
      const meta = data.user.user_metadata as { role?: UserRole; name?: string } | undefined;
      if (meta?.role) {
        setProfile({
          id: data.user.id,
          name: (meta as { name?: string }).name || data.user.email || "User",
          email: data.user.email ?? "",
          role: meta.role,
          avatar: null,
          createdAt: Date.now(),
        });
        setRole(meta.role);
      }
    }
  };

  const signOutUser = async () => {
    if (!supabase) {
      throw new Error("Supabase client not configured");
    }
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw error;
    }
    setUser(null);
    setProfile(null);
    setRole(null);
  };

  const updateProfile = async (updates: { name?: string; email?: string }) => {
    if (!supabase || !user) {
      throw new Error("Not signed in");
    }
    const { name, email } = updates;
    if (email !== undefined) {
      const { error: authError } = await supabase.auth.updateUser({ email });
      if (authError) throw authError;
    }
    const { data: current } = await supabase
      .from("users")
      .select("name, email")
      .eq("id", user.id)
      .single();
    const nextName = name !== undefined ? name : current?.name;
    const nextEmail = email !== undefined ? email : current?.email;
    if (nextName !== undefined || nextEmail !== undefined) {
      const { error: dbError } = await supabase
        .from("users")
        .update({
          ...(nextName !== undefined && { name: nextName }),
          ...(nextEmail !== undefined && { email: nextEmail }),
        })
        .eq("id", user.id);
      if (dbError) throw dbError;
    }
    await loadProfile(user);
  };

  const updatePassword = async (newPassword: string) => {
    if (!supabase) {
      throw new Error("Supabase client not configured");
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  };

  const value = useMemo(
    () => ({
      user,
      profile,
      role,
      loading,
      signUp,
      signIn,
      signOutUser,
      updateProfile,
      updatePassword,
    }),
    [user, profile, role, loading, signUp, signIn, signOutUser, updateProfile, updatePassword]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
