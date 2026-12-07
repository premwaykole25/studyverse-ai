import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RotateCcw,
  Shuffle,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  AiErrorBanner,
  EmptyState,
  MaterialSelectorBar,
  SkeletonBlock,
} from '@/components/ui/Common';
import { ApiClientError, generateFlashcardsApi } from '@/lib/api';
import { useStudyVerse } from '@/store/StudyVerseContext';
import type { FlashcardDeck } from '@/types/studyverse';

export const FlashcardsPage: React.FC = () => {
  const {
    state,
    activeMaterial,
    saveFlashcardDeck,
    updateFlashcardStatus,
    pushToast,
  } = useStudyVerse();

  const [count, setCount] = useState(12);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ code?: string; message: string; retryable?: boolean } | null>(
    null
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [filter, setFilter] = useState<'all' | 'needs-revision' | 'known'>('all');
  const [shuffleOrder, setShuffleOrder] = useState<string[] | null>(null);

  const activeDeck = useMemo(() => {
    if (!activeMaterial) return null;
    return state.flashcardDecks.find((d) => d.materialId === activeMaterial.id) || null;
  }, [activeMaterial, state.flashcardDecks]);

  const [prevDeckId, setPrevDeckId] = useState<string | undefined>(activeDeck?.id);
  if (activeDeck?.id !== prevDeckId) {
    setPrevDeckId(activeDeck?.id);
    setCurrentIndex(0);
    setFlipped(false);
    setShuffleOrder(null);
  }

  const cards = useMemo(() => {
    if (!activeDeck) return [];
    let list = [...activeDeck.cards];
    if (shuffleOrder) {
      const idxMap = new Map(shuffleOrder.map((id, i) => [id, i]));
      list.sort((a, b) => (idxMap.get(a.id) ?? 999) - (idxMap.get(b.id) ?? 999));
    }
    if (filter !== 'all') {
      list = list.filter((c) => c.status === filter);
    }
    return list;
  }, [activeDeck, shuffleOrder, filter]);

  const safeIndex = Math.min(currentIndex, Math.max(0, cards.length - 1));
  const currentCard = cards[safeIndex] || null;

  const stats = useMemo(() => {
    if (!activeDeck) return { total: 0, known: 0, revision: 0, pct: 0 };
    const total = activeDeck.cards.length;
    const known = activeDeck.cards.filter((c) => c.status === 'known').length;
    const revision = activeDeck.cards.filter((c) => c.status === 'needs-revision').length;
    return {
      total,
      known,
      revision,
      pct: total > 0 ? Math.round((known / total) * 100) : 0,
    };
  }, [activeDeck]);

  const handleGenerate = async () => {
    if (!activeMaterial) return;
    setError(null);
    setLoading(true);
    try {
      const res = await generateFlashcardsApi({
        title: activeMaterial.title,
        content: activeMaterial.extractedText,
        count,
      });

      const deck: FlashcardDeck = {
        id: `deck-${activeMaterial.id}`,
        materialId: activeMaterial.id,
        title: activeMaterial.title,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        cards: res.data.cards.map((c, idx) => ({
          id: `fc-${Date.now()}-${idx}`,
          front: c.front,
          back: c.back,
          topic: c.topic,
          difficulty: c.difficulty,
          sourceRef: c.sourceRef,
          status: 'unreviewed',
        })),
      };

      saveFlashcardDeck(deck);
      setCurrentIndex(0);
      setFlipped(false);
      setFilter('all');
      setShuffleOrder(null);
      pushToast({
        title: 'Flashcard Deck Created',
        description: `Generated ${deck.cards.length} active-recall cards.`,
        variant: 'success',
      });
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        code: apiErr?.code,
        message: apiErr?.message || 'Failed to generate flashcards.',
        retryable: apiErr?.retryable ?? true,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleShuffle = () => {
    if (!activeDeck) return;
    const ids = activeDeck.cards.map((c) => c.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffleOrder(ids);
    setCurrentIndex(0);
    setFlipped(false);
  };

  const markCard = (status: 'known' | 'needs-revision') => {
    if (!activeDeck || !currentCard) return;
    updateFlashcardStatus(activeDeck.id, currentCard.id, status);
    setFlipped(false);
    if (safeIndex < cards.length - 1) {
      setCurrentIndex((i) => i + 1);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          AI Flashcard Studio
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Active-recall flashcards generated directly from your uploaded material.
        </p>
      </div>

      <MaterialSelectorBar
        rightSlot={
          <div className="flex items-center gap-2">
            <select
              aria-label="Number of flashcards"
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-navy-950"
            >
              <option value={8}>8 Cards</option>
              <option value={12}>12 Cards</option>
              <option value={18}>18 Cards</option>
              <option value={24}>24 Cards</option>
            </select>
            <button
              type="button"
              disabled={!activeMaterial || loading}
              onClick={handleGenerate}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Generate Flashcards
            </button>
          </div>
        }
      />

      <AiErrorBanner error={error} onRetry={handleGenerate} onDismiss={() => setError(null)} />

      {!activeMaterial ? (
        <EmptyState
          icon={<Zap className="h-6 w-6" />}
          title="No material selected"
          description="Upload or select a study material to generate flashcards."
          action={
            <Link to="/workspace" className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
              Import Material
            </Link>
          }
        />
      ) : loading ? (
        <SkeletonBlock lines={5} />
      ) : !activeDeck ? (
        <EmptyState
          icon={<Zap className="h-6 w-6" />}
          title="No flashcards for this material yet"
          description={`Click "Generate Flashcards" to create active-recall Q&A cards from "${activeMaterial.title}".`}
          action={
            <button
              type="button"
              onClick={handleGenerate}
              className="rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Generate Flashcards
            </button>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Completion Stats Bar */}
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-navy-900">
              <p className="text-xs text-slate-500">Mastery Progress</p>
              <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">{stats.pct}%</p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${stats.pct}%` }} />
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-navy-900">
              <p className="text-xs text-slate-500">Known Cards</p>
              <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
                {stats.known} / {stats.total}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-navy-900">
              <p className="text-xs text-slate-500">Needs Revision</p>
              <p className="mt-1 text-xl font-bold text-amber-600 dark:text-amber-400">
                {stats.revision}
              </p>
            </div>
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-navy-900">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">Filter Deck</span>
              </div>
              <div className="mt-2 flex gap-1.5">
                {(['all', 'needs-revision', 'known'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => {
                      setFilter(f);
                      setCurrentIndex(0);
                      setFlipped(false);
                    }}
                    className={`rounded-lg px-2 py-1 text-[11px] font-semibold capitalize ${
                      filter === f
                        ? 'bg-brand-600 text-white'
                        : 'bg-slate-100 text-slate-600 dark:bg-navy-950 dark:text-slate-400'
                    }`}
                  >
                    {f.replace('-', ' ')}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {cards.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-6 w-6" />}
              title="No cards match this filter"
              description="Switch back to All cards to review the full deck."
              action={
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  Show All Cards
                </button>
              }
            />
          ) : (
            <div className="mx-auto max-w-2xl space-y-5">
              {/* Flip Card */}
              <div className="perspective-1200">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setFlipped((f) => !f)}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      setFlipped((f) => !f);
                    }
                  }}
                  className={`preserve-3d relative min-h-[290px] w-full cursor-pointer transition-transform duration-500 ${
                    flipped ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* Front */}
                  <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-7 shadow-elevated dark:border-slate-800 dark:bg-navy-900">
                    <div className="flex items-center justify-between text-xs">
                      <span className="rounded-full bg-brand-50 px-2.5 py-1 font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                        {currentCard?.topic} • {currentCard?.difficulty}
                      </span>
                      <span className="font-semibold text-slate-400">
                        Card {safeIndex + 1} of {cards.length}
                      </span>
                    </div>

                    <div className="my-6 text-center">
                      <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-slate-400">
                        Question
                      </p>
                      <h3 className="text-lg font-semibold leading-snug text-slate-900 dark:text-white sm:text-xl">
                        {currentCard?.front}
                      </h3>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>Source: {currentCard?.sourceRef}</span>
                      <span>Click card to reveal answer</span>
                    </div>
                  </div>

                  {/* Back */}
                  <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-3xl border border-brand-300 bg-gradient-to-br from-brand-50 via-white to-indigo-50 p-7 shadow-elevated dark:border-brand-700/70 dark:from-navy-900 dark:via-brand-950/40 dark:to-navy-900">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                        Answer
                      </span>
                      <span className="rounded-full bg-white/80 px-2.5 py-0.5 font-medium capitalize text-slate-700 dark:bg-navy-950 dark:text-slate-300">
                        {currentCard?.status.replace('-', ' ')}
                      </span>
                    </div>

                    <div className="my-6 text-center">
                      <p className="text-base leading-relaxed text-slate-800 dark:text-slate-100 sm:text-lg">
                        {currentCard?.back}
                      </p>
                    </div>

                    <div className="text-center text-xs text-slate-500">
                      Click to flip back to question
                    </div>
                  </div>
                </div>
              </div>

              {/* Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safeIndex === 0}
                    onClick={() => {
                      setFlipped(false);
                      setCurrentIndex((i) => Math.max(0, i - 1));
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-navy-900 dark:text-slate-200"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={safeIndex >= cards.length - 1}
                    onClick={() => {
                      setFlipped(false);
                      setCurrentIndex((i) => Math.min(cards.length - 1, i + 1));
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-navy-900 dark:text-slate-200"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleShuffle}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-navy-900 dark:text-slate-200"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    Shuffle
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => markCard('needs-revision')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Needs Revision
                  </button>
                  <button
                    type="button"
                    onClick={() => markCard('known')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark as Known
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
