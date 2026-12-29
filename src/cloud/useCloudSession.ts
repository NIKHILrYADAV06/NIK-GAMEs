import { useEffect, useState } from "react";
import {
  getStoredSession,
  getValidCloudSession,
  isCloudConfigured,
  subscribeCloudSession,
  type CloudSession,
  type CloudUser,
} from "./supabase";

export interface CloudAccountState {
  configured: boolean;
  session: CloudSession | null;
  user: CloudUser | null;
}

/** Reactive Supabase session (refreshes an expired token once on mount). */
export function useCloudSession(): CloudAccountState {
  const [session, setSession] = useState<CloudSession | null>(() => getStoredSession());

  useEffect(() => {
    const unsubscribe = subscribeCloudSession(setSession);
    void getValidCloudSession();
    return unsubscribe;
  }, []);

  return {
    configured: isCloudConfigured(),
    session,
    user: session?.user ?? null,
  };
}
