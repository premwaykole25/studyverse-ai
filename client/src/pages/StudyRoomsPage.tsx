import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  HelpCircle,
  Loader2,
  LogIn,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Share2,
  Trophy,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '@/components/ui/Common';
import {
  ApiClientError,
  createRoomApi,
  generateQuizApi,
  getRoomApi,
  joinRoomApi,
  launchRoomQuizApi,
  listRoomsApi,
  postRoomMessageApi,
  shareRoomMaterialApi,
  submitRoomQuizScoreApi,
  type StudyRoomFull,
  type StudyRoomSummary,
} from '@/lib/api';
import { useStudyVerse } from '@/store/StudyVerseContext';

export const StudyRoomsPage: React.FC = () => {
  const { state, addMaterial, pushToast } = useStudyVerse();

  const [roomsList, setRoomsList] = useState<StudyRoomSummary[]>([]);
  const [activeRoom, setActiveRoom] = useState<StudyRoomFull | null>(null);

  const [roomName, setRoomName] = useState('');
  const [roomSubject, setRoomSubject] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);

  const [shareMaterialId, setShareMaterialId] = useState('');
  const [chatText, setChatText] = useState('');
  const [generatingQuiz, setGeneratingQuiz] = useState(false);

  // Room Quiz taking state
  const [takingQuiz, setTakingQuiz] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmittedScore, setQuizSubmittedScore] = useState<number | null>(null);

  const fetchDirectory = useCallback(async () => {
    try {
      const res = await listRoomsApi();
      setRoomsList(res.rooms);
    } catch {
      // silent directory refresh failure
    }
  }, []);

  const refreshActiveRoom = useCallback(async (code: string) => {
    try {
      const res = await getRoomApi(code);
      setActiveRoom(res.room);
    } catch {
      // ignore transient poll error
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    void listRoomsApi()
      .then((res) => {
        if (mounted) setRoomsList(res.rooms);
      })
      .catch(() => {
        // silent directory refresh failure
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Live 4-second sync polling inside an active room
  const activeRoomCode = activeRoom?.code;
  useEffect(() => {
    if (!activeRoomCode) return;
    const id = setInterval(() => {
      refreshActiveRoom(activeRoomCode);
    }, 4000);
    return () => clearInterval(id);
  }, [activeRoomCode, refreshActiveRoom]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName.trim() || !roomSubject.trim()) return;
    setBusy(true);
    try {
      const res = await createRoomApi({
        name: roomName.trim(),
        subject: roomSubject.trim(),
        hostName: state.profile.name,
        hostInitials: state.profile.avatarInitials,
      });
      setActiveRoom(res.room);
      setRoomName('');
      setRoomSubject('');
      fetchDirectory();
      pushToast({
        title: `Room Created: ${res.room.code}`,
        description: 'Share this code with classmates to collaborate live.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Could Not Create Room',
        description: err instanceof ApiClientError ? err.message : 'Server error',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (codeToJoin: string) => {
    const clean = codeToJoin.trim().toUpperCase();
    if (!clean) return;
    setBusy(true);
    try {
      const res = await joinRoomApi({
        code: clean,
        memberName: state.profile.name,
        memberInitials: state.profile.avatarInitials,
      });
      setActiveRoom(res.room);
      setJoinCode('');
      setTakingQuiz(false);
      setQuizSubmittedScore(null);
      fetchDirectory();
      pushToast({ title: `Joined ${res.room.name}`, variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Join Failed',
        description: err instanceof ApiClientError ? err.message : 'Room not found',
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleShareMaterial = async () => {
    if (!activeRoom) return;
    const mat = state.materials.find((m) => m.id === (shareMaterialId || state.materials[0]?.id));
    if (!mat) return;
    try {
      const res = await shareRoomMaterialApi(activeRoom.code, {
        id: mat.id,
        title: mat.title,
        sourceType: mat.sourceType,
        wordCount: mat.wordCount,
        extractedText: mat.extractedText,
        sharedBy: state.profile.name,
      });
      setActiveRoom(res.room);
      pushToast({ title: `Shared "${mat.title}" to room`, variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Share Failed',
        description: err instanceof ApiClientError ? err.message : 'Error sharing material',
        variant: 'error',
      });
    }
  };

  const handleLaunchGroupQuiz = async (materialText: string, materialTitle: string) => {
    if (!activeRoom) return;
    setGeneratingQuiz(true);
    try {
      const quizRes = await generateQuizApi({
        title: materialTitle,
        content: materialText,
        difficulty: 'medium',
        count: 5,
        questionType: 'mixed',
      });

      const roomRes = await launchRoomQuizApi(activeRoom.code, {
        title: `Room Quiz: ${materialTitle}`,
        createdBy: state.profile.name,
        questions: quizRes.data.questions.map((q, idx) => ({
          id: `rq-item-${Date.now()}-${idx}`,
          question: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
          topic: q.topic,
        })),
      });
      setActiveRoom(roomRes.room);
      setTakingQuiz(false);
      setQuizSubmittedScore(null);
      setQuizAnswers({});
      pushToast({ title: 'Group Quiz Launched!', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Quiz Generation Failed',
        description: err instanceof ApiClientError ? err.message : 'Check server Gemini status',
        variant: 'error',
      });
    } finally {
      setGeneratingQuiz(false);
    }
  };

  const handleSubmitRoomQuiz = async () => {
    if (!activeRoom?.activeQuiz) return;
    const qs = activeRoom.activeQuiz.questions;
    let correct = 0;
    for (const q of qs) {
      if (quizAnswers[q.id] === q.correctIndex) correct += 1;
    }
    const pct = Math.round((correct / qs.length) * 100);
    try {
      const res = await submitRoomQuizScoreApi(activeRoom.code, {
        memberName: state.profile.name,
        memberInitials: state.profile.avatarInitials,
        scorePercent: pct,
      });
      setActiveRoom(res.room);
      setQuizSubmittedScore(pct);
      pushToast({ title: `Score Submitted: ${pct}%`, variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Submission Failed',
        description: err instanceof ApiClientError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom || !chatText.trim()) return;
    const text = chatText.trim();
    setChatText('');
    try {
      const res = await postRoomMessageApi(activeRoom.code, {
        author: state.profile.name,
        initials: state.profile.avatarInitials,
        text,
      });
      setActiveRoom(res.room);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Collaborative Study Rooms
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Create live study rooms, share uploaded materials, compete in group quizzes, and compare member progress.
          </p>
        </div>
        {activeRoom && (
          <button
            type="button"
            onClick={() => {
              setActiveRoom(null);
              fetchDirectory();
            }}
            className="sv-btn-secondary"
          >
            ← All Rooms
          </button>
        )}
      </div>

      {!activeRoom ? (
        <div className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            {/* Create Room */}
            <form onSubmit={handleCreateRoom} className="sv-card space-y-4 p-6">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Plus className="h-4 w-4 text-brand-500" />
                Create New Study Room
              </div>
              <input
                type="text"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder="Room Name (e.g., Finals CS-304 Prep Squad)"
                className="sv-input"
              />
              <input
                type="text"
                value={roomSubject}
                onChange={(e) => setRoomSubject(e.target.value)}
                placeholder="Subject (e.g., Machine Learning)"
                className="sv-input"
              />
              <button
                type="submit"
                disabled={busy || !roomName.trim() || !roomSubject.trim()}
                className="sv-btn-primary w-full"
              >
                Create Study Room
              </button>
            </form>

            {/* Join Room */}
            <div className="sv-card flex flex-col justify-between p-6">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <LogIn className="h-4 w-4 text-emerald-500" />
                  Join Room by Code
                </div>
                <p className="text-xs text-slate-500">
                  Enter a room code shared by a classmate (for example, <code className="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-navy-950">SV-4829</code>).
                </p>
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="SV-XXXX"
                  className="sv-input font-mono uppercase"
                />
              </div>
              <button
                type="button"
                disabled={busy || !joinCode.trim()}
                onClick={() => handleJoinRoom(joinCode)}
                className="sv-btn-primary mt-4 w-full"
              >
                Join Study Room
              </button>
            </div>
          </div>

          {/* Active Directory */}
          <div className="sv-card p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Active Study Rooms ({roomsList.length})
              </h2>
              <button type="button" onClick={fetchDirectory} className="sv-btn-secondary">
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
            </div>

            {roomsList.length === 0 ? (
              <EmptyState
                icon={<Users className="h-6 w-6" />}
                title="No active study rooms yet"
                description="Create the first study room above and invite classmates using its room code."
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {roomsList.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-navy-950"
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-md bg-brand-50 px-2 py-0.5 font-mono text-xs font-bold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                        {r.code}
                      </span>
                      <span className="text-[11px] text-slate-500">{r.memberCount} members</span>
                    </div>
                    <h3 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                      {r.name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {r.subject} • Host: {r.hostName}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleJoinRoom(r.code)}
                      className="mt-3 w-full rounded-xl bg-brand-600 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                    >
                      Enter Room
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Live Room Workspace */
        <div className="space-y-6">
          {/* Room Banner */}
          <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-navy-900 via-brand-950 to-indigo-950 p-6 text-white shadow-elevated dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-white/15 px-2.5 py-1 font-mono text-xs font-bold">
                    {activeRoom.code}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(activeRoom.code);
                      pushToast({ title: 'Copied Room Code', variant: 'success' });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] hover:bg-white/20"
                  >
                    <Copy className="h-3 w-3" />
                    Copy Code
                  </button>
                </div>
                <h2 className="mt-2 text-xl font-bold">{activeRoom.name}</h2>
                <p className="text-xs text-indigo-200">
                  Subject: {activeRoom.subject} • {activeRoom.members.length} members • Syncing live
                </p>
              </div>
              <button
                type="button"
                onClick={() => refreshActiveRoom(activeRoom.code)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold hover:bg-white/25"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Sync Now
              </button>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Column: Shared Materials + Group Quiz */}
            <div className="space-y-6 lg:col-span-7">
              {/* Shared Materials */}
              <div className="sv-card p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <Share2 className="h-4 w-4 text-brand-500" />
                    Shared Study Materials ({activeRoom.sharedMaterials.length})
                  </h3>

                  {state.materials.length > 0 && (
                    <div className="flex items-center gap-2">
                      <select
                        value={shareMaterialId || state.materials[0]?.id || ''}
                        onChange={(e) => setShareMaterialId(e.target.value)}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-950"
                      >
                        {state.materials.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.title}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleShareMaterial}
                        className="rounded-xl bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                      >
                        Share
                      </button>
                    </div>
                  )}
                </div>

                {activeRoom.sharedMaterials.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No materials shared yet. Pick one of your uploaded materials above to share with the room.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {activeRoom.sharedMaterials.map((sm) => (
                      <div
                        key={sm.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-navy-950"
                      >
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            {sm.title}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Shared by {sm.sharedBy} • {sm.wordCount} words
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              addMaterial({
                                id: `mat-room-${Date.now()}`,
                                title: sm.title,
                                sourceType: 'text',
                                extractedText: sm.extractedText,
                                wordCount: sm.wordCount,
                                createdAt: new Date().toISOString(),
                                updatedAt: new Date().toISOString(),
                              });
                              pushToast({
                                title: 'Saved to My Materials',
                                variant: 'success',
                              });
                            }}
                            className="sv-btn-secondary"
                          >
                            <Download className="h-3 w-3" />
                            Save Copy
                          </button>
                          <button
                            type="button"
                            disabled={generatingQuiz}
                            onClick={() => handleLaunchGroupQuiz(sm.extractedText, sm.title)}
                            className="inline-flex items-center gap-1 rounded-xl bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                          >
                            {generatingQuiz ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <HelpCircle className="h-3 w-3" />
                            )}
                            Start Group Quiz
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Group Quiz Arena */}
              <div className="sv-card p-5">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <HelpCircle className="h-4 w-4 text-emerald-500" />
                  Room Quiz Challenge
                </h3>

                {!activeRoom.activeQuiz ? (
                  <p className="text-xs text-slate-500">
                    Share a material above and click &ldquo;Start Group Quiz&rdquo; so everyone in this room can take the same quiz and compare scores.
                  </p>
                ) : !takingQuiz && quizSubmittedScore === null ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {activeRoom.activeQuiz.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {activeRoom.activeQuiz.questions.length} questions • Launched by{' '}
                        {activeRoom.activeQuiz.createdBy}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setTakingQuiz(true);
                        setQuizAnswers({});
                      }}
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Take Room Quiz
                    </button>
                  </div>
                ) : quizSubmittedScore !== null ? (
                  <div className="rounded-xl border border-brand-200 bg-brand-50/50 p-4 text-center dark:border-brand-900 dark:bg-brand-950/30">
                    <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-500" />
                    <p className="mt-2 text-base font-bold text-slate-900 dark:text-white">
                      You scored {quizSubmittedScore}%!
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Your score is posted on the room leaderboard.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setQuizSubmittedScore(null);
                        setTakingQuiz(true);
                        setQuizAnswers({});
                      }}
                      className="sv-btn-secondary mt-3"
                    >
                      Retake Quiz
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {activeRoom.activeQuiz.questions.map((q, idx) => (
                      <div key={q.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          Q{idx + 1}. {q.question}
                        </p>
                        <div className="mt-2.5 grid gap-1.5">
                          {q.options.map((opt, oi) => (
                            <button
                              key={oi}
                              type="button"
                              onClick={() =>
                                setQuizAnswers((prev) => ({ ...prev, [q.id]: oi }))
                              }
                              className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                                quizAnswers[q.id] === oi
                                  ? 'border-brand-500 bg-brand-50 font-semibold text-brand-900 dark:bg-brand-950/50 dark:text-white'
                                  : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800'
                              }`}
                            >
                              {String.fromCharCode(65 + oi)}. {opt}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={handleSubmitRoomQuiz}
                      className="sv-btn-primary w-full"
                    >
                      Submit Room Quiz Answers
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Progress Comparison + Live Chat */}
            <div className="space-y-6 lg:col-span-5">
              {/* Leaderboard & Progress Comparison Chart */}
              <div className="sv-card p-5">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Trophy className="h-4 w-4 text-amber-500" />
                  Member Progress Comparison
                </h3>

                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={activeRoom.members}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar
                        dataKey="bestScorePercent"
                        name="Best Score %"
                        fill="#6366f1"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-3 space-y-2">
                  {[...activeRoom.members]
                    .sort((a, b) => b.bestScorePercent - a.bestScorePercent)
                    .map((m, idx) => (
                      <div
                        key={m.name}
                        className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-navy-950"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-400">#{idx + 1}</span>
                          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-600 text-[10px] font-bold text-white">
                            {m.initials}
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {m.name}
                          </span>
                        </div>
                        <span className="font-bold text-brand-600 dark:text-brand-400">
                          {m.bestScorePercent}% ({m.quizzesCompleted} quizzes)
                        </span>
                      </div>
                    ))}
                </div>
              </div>

              {/* Room Chat */}
              <div className="sv-card flex h-80 flex-col overflow-hidden">
                <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <MessageSquare className="h-4 w-4 text-blue-500" />
                    Room Discussion
                  </h3>
                </div>
                <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
                  {activeRoom.messages.map((msg) => (
                    <div key={msg.id} className="text-xs">
                      <span className="font-bold text-brand-600 dark:text-brand-400">
                        {msg.author}:{' '}
                      </span>
                      <span className="text-slate-700 dark:text-slate-300">{msg.text}</span>
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={handleSendMessage}
                  className="flex gap-2 border-t border-slate-200 p-2.5 dark:border-slate-800"
                >
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Message teammates..."
                    className="sv-input py-2 text-xs"
                  />
                  <button type="submit" className="sv-btn-primary px-3 py-2">
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
