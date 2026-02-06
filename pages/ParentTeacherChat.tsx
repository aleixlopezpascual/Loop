import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Loader2, MessageCircle, Send, Trash2, UserPlus } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { ParentTeacherThreadWithNames } from "../types";
import { getTeachersForParent } from "../services/classroomService";
import {
  deleteThread,
  getMessages,
  getOrCreateThread,
  getThreadsForParent,
  sendMessage,
} from "../services/parentChatService";
import type { ParentTeacherMessage } from "../types";

const ParentTeacherChat: React.FC = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const threadId = searchParams.get("thread");
  const [threads, setThreads] = useState<ParentTeacherThreadWithNames[]>([]);
  const [teachers, setTeachers] = useState<{ teacherId: string; name: string; email: string }[]>(
    []
  );
  const [messages, setMessages] = useState<ParentTeacherMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isLoadingThreads, setIsLoadingThreads] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [showNewChat, setShowNewChat] = useState(false);
  const [error, setError] = useState("");
  const [pendingDeleteThreadId, setPendingDeleteThreadId] = useState<string | null>(null);
  const [deletingThreadId, setDeletingThreadId] = useState<string | null>(null);

  const loadThreads = useCallback(async () => {
    if (!user) return;
    setIsLoadingThreads(true);
    setError("");
    try {
      const data = await getThreadsForParent(user.id);
      setThreads(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load conversations.");
    } finally {
      setIsLoadingThreads(false);
    }
  }, [user]);

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  useEffect(() => {
    if (!user) return;
    getTeachersForParent(user.id)
      .then(setTeachers)
      .catch(() => setTeachers([]));
  }, [user]);

  useEffect(() => {
    if (!threadId || !user) {
      setMessages([]);
      return;
    }
    setIsLoadingMessages(true);
    getMessages(threadId)
      .then(setMessages)
      .catch(() => setMessages([]))
      .finally(() => setIsLoadingMessages(false));
  }, [threadId, user]);

  const handleStartThread = async (teacherId: string) => {
    if (!user) return;
    setError("");
    try {
      const thread = await getOrCreateThread({
        parentId: user.id,
        teacherId,
        studentId: null,
      });
      setSearchParams({ thread: thread.id });
      setShowNewChat(false);
      loadThreads();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start conversation.");
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!threadId || !user || !newMessage.trim()) return;
    setIsSending(true);
    try {
      const msg = await sendMessage({
        threadId,
        senderId: user.id,
        body: newMessage.trim(),
      });
      setMessages((prev) => [...prev, msg]);
      setNewMessage("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send message.");
    } finally {
      setIsSending(false);
    }
  };

  const currentThread = threads.find((t) => t.id === threadId);

  const handleDeleteThread = async (t: ParentTeacherThreadWithNames) => {
    setPendingDeleteThreadId(null);
    setDeletingThreadId(t.id);
    try {
      await deleteThread(t.id);
      setThreads((prev) => prev.filter((th) => th.id !== t.id));
      if (threadId === t.id) {
        setSearchParams({});
        setMessages([]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete conversation.");
    } finally {
      setDeletingThreadId(null);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h2 className="text-3xl font-extrabold text-[#3e2723] font-display">Chat with teachers</h2>
        <p className="text-[#3e2723]/70 font-display mt-1">
          Message the teachers of your children&apos;s classes.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-100 text-red-700 text-sm font-semibold px-4 py-3">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#001d3d]">Conversations</span>
            <button
              type="button"
              onClick={() => setShowNewChat(!showNewChat)}
              className="flex items-center gap-1 text-sm font-bold text-[#001d3d] hover:underline"
            >
              <UserPlus size={16} /> New
            </button>
          </div>
          {showNewChat && (
            <div className="space-y-1 pt-2 border-t border-[#3e2723]/10">
              {teachers.length === 0 ? (
                <p className="text-sm text-[#3e2723]/60">
                  No teachers yet. Your children need to join classes first.
                </p>
              ) : (
                teachers.map((t) => (
                  <button
                    key={t.teacherId}
                    type="button"
                    onClick={() => handleStartThread(t.teacherId)}
                    className="w-full text-left rounded-xl border border-[#3e2723]/10 px-3 py-2 text-sm hover:bg-[#f0f2f5]"
                  >
                    {t.name}
                  </button>
                ))
              )}
            </div>
          )}
          {isLoadingThreads ? (
            <div className="flex items-center gap-2 text-[#3e2723]/60 text-sm py-4">
              <Loader2 className="animate-spin" size={16} /> Loading...
            </div>
          ) : (
            <div className="space-y-1">
              {threads.map((t) => (
                <div
                  key={t.id}
                  onClick={() => setSearchParams({ thread: t.id })}
                  className={`rounded-xl px-3 py-2 text-sm transition-colors cursor-pointer flex flex-col gap-2 group ${
                    threadId === t.id
                      ? "bg-[#001d3d]/10 border border-[#001d3d]/20"
                      : "border border-transparent hover:bg-[#f0f2f5]"
                  }`}
                >
                  <div className="flex justify-between items-center">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-[#3e2723] truncate">
                        {t.teacherName ?? "Teacher"}
                      </p>
                      {t.studentName && (
                        <p className="text-xs text-[#3e2723]/60">re: {t.studentName}</p>
                      )}
                    </div>
                    {pendingDeleteThreadId !== t.id ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPendingDeleteThreadId(t.id);
                        }}
                        className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-md shrink-0 opacity-0 group-hover:opacity-100 transition-all"
                        aria-label="Delete conversation"
                      >
                        <Trash2 size={14} />
                      </button>
                    ) : null}
                  </div>
                  {pendingDeleteThreadId === t.id && (
                    <div
                      className="flex flex-nowrap items-center gap-1.5 text-[11px] font-semibold text-[#3e2723]/70"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="shrink-0 rounded-full bg-red-50 text-red-600 px-1.5 py-0.5 whitespace-nowrap">
                        Confirm delete?
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteThread(t);
                        }}
                        className="shrink-0 px-1.5 py-0.5 rounded-full bg-red-600 text-white hover:bg-red-700 whitespace-nowrap text-[11px]"
                        disabled={deletingThreadId === t.id}
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPendingDeleteThreadId(null);
                        }}
                        className="shrink-0 px-1.5 py-0.5 rounded-full border border-[#3e2723]/20 text-[#3e2723] hover:bg-[#f0f2f5] whitespace-nowrap text-[11px]"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="md:col-span-2 bg-white rounded-3xl border border-[#3e2723]/10 shadow-sm flex flex-col min-h-[400px]">
          {!threadId ? (
            <div className="flex-1 flex items-center justify-center text-[#3e2723]/50 p-8">
              <div className="text-center">
                <MessageCircle size={48} className="mx-auto mb-2 opacity-50" />
                <p>Select a conversation or start a new chat with a teacher.</p>
              </div>
            </div>
          ) : (
            <>
              <div className="p-4 border-b border-[#3e2723]/10">
                <p className="font-bold text-[#3e2723]">
                  {currentThread?.teacherName ?? "Teacher"}
                </p>
                {currentThread?.studentName && (
                  <p className="text-sm text-[#3e2723]/60">re: {currentThread.studentName}</p>
                )}
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
                {isLoadingMessages ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="animate-spin text-[#3e2723]/40" size={24} />
                  </div>
                ) : (
                  messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${msg.senderId === user?.id ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-2 ${
                          msg.senderId === user?.id
                            ? "bg-[#001d3d] text-white"
                            : "bg-[#f0f2f5] text-[#3e2723]"
                        }`}
                      >
                        <p className="text-sm whitespace-pre-wrap">{msg.body}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <form onSubmit={handleSend} className="p-4 border-t border-[#3e2723]/10 flex gap-2">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type a message..."
                  className="flex-1 rounded-xl border border-[#3e2723]/20 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-[#001d3d]/40"
                  disabled={isSending}
                />
                <button
                  type="submit"
                  disabled={isSending || !newMessage.trim()}
                  className="rounded-xl bg-[#001d3d] text-white p-2 hover:bg-[#002855] disabled:opacity-50"
                >
                  <Send size={20} />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ParentTeacherChat;
