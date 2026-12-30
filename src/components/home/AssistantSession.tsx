"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { maxTurns } from "@/lib/assistant/config";
import { findDisplayedWork } from "@/lib/assistant/context";
import type { Answer, ChatContext } from "@/lib/assistant/types";

type Session = {
  scope: string;
  history: { question: string; reply?: Omit<Answer, "context"> }[];
  context: ChatContext;
};
const AssistantSession = createContext<[Session, Dispatch<SetStateAction<Session>>] | null>(null);

// Keep only this tab's in-memory conversation when opening a work or navigating back.
export function AssistantSessionProvider({ children }: { children: ReactNode }) {
  const session = useState<Session>({ scope: "", history: [], context: { ids: [] } });
  return <AssistantSession.Provider value={session}>{children}</AssistantSession.Provider>;
}

export function useAssistantSession(scope: string) {
  const value = useContext(AssistantSession);
  if (!value) throw new Error("Missing AssistantSessionProvider");
  const [session, setSession] = value;
  useEffect(() => {
    setSession((old) => (old.scope === scope ? old : { ...old, scope, context: { ids: [] } }));
  }, [scope, setSession]);
  const context: ChatContext = session.scope === scope ? session.context : { ids: [] };
  return {
    history: session.history,
    context,
    selectWork(id: string) {
      setSession((old) => {
        if (old.scope !== scope) return old;
        const work = findDisplayedWork(old.context, id);
        if (!work) return old;
        return {
          ...old,
          context: {
            ...old.context,
            selected: id,
            eventId: work.eventId ?? undefined,
            pendingIntent: undefined,
            pendingEvent: undefined,
          },
        };
      });
    },
    start(question: string) {
      // A visitor can send a question before the initial scope effect has committed.
      setSession((old) => ({
        scope,
        context: old.scope === scope ? old.context : { ids: [] },
        history: [...old.history.slice(1 - maxTurns), { question }],
      }));
    },
    finish(question: string, { context: next, ...reply }: Answer) {
      setSession((old) => ({
        ...old,
        context: old.scope === scope ? (next ?? { ids: [] }) : old.context,
        history: [...old.history.slice(0, -1), { question, reply }],
      }));
    },
  };
}
