import { registerPlugin } from '@capacitor/core';
import {
  Check,
  Microphone,
  PencilSimple,
  Stop,
  Trash,
  X,
} from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { Wallet as WalletIcon } from '@phosphor-icons/react';
import { Field, Notice } from '../demo/components';
import { native, request } from './client';
import {
  Options,
  amount as toPaisa,
  catalogName,
  today,
  walletOptions,
  type FinanceProps,
} from './Finance';
import { TopicIcon, topicNames } from './brand';
import { localError, type Copy } from './copy';
import type { Workspace } from './types';

const AndroidSpeech = registerPlugin<{
  recognize(input: { language: string }): Promise<{ transcript: string }>;
}>('SmartSpeech');
type Recognition = {
  lang: string;
  continuous?: boolean;
  interimResults?: boolean;
  onresult:
    | ((e: {
        resultIndex?: number;
        results: ArrayLike<
          ArrayLike<{ transcript: string }> & { isFinal?: boolean }
        >;
      }) => void)
    | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop?: () => void;
  abort: () => void;
};
type Parsed = {
  note: string;
  amount: string;
  intent: string;
  wallet?: string;
  topic?: string;
  daysAgo?: number;
};
type Row = {
  note: string;
  amount: string;
  intent: string;
  wallet: string;
  category: string;
  date: string;
};
/** Spoken examples: everyone speaks to TakaFlow in Bangla. */
const voiceExamples = [
  'দুপুরের খাবার ১৫০ টাকা',
  'রিকশা ভাড়া ষাট টাকা আর নাস্তা পঞ্চাশ টাকা',
  'বিকাশে বিদ্যুৎ বিল বারোশো টাকা দিলাম',
  'গতকাল বেতন পেয়েছি চল্লিশ হাজার টাকা',
];
const textKey = (id: string) => 'takaflow.smart-draft.' + id;
function readText(id: string) {
  try {
    return localStorage.getItem(textKey(id)) ?? '';
  } catch {
    return '';
  }
}
export function OfflineText({ c, user }: { c: Copy; user: string }) {
  const [text, setText] = useState(() => readText(user));
  const [message, setMessage] = useState('');
  return (
    <section className="panel">
      <h2>{c.b('offline')}</h2>
      <Field label={c.b('transcript')}>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={4000}
        />
      </Field>
      <button
        onClick={() => {
          try {
            localStorage.setItem(textKey(user), text);
            setMessage(c.l('offlineSaved'));
          } catch {
            setMessage(c.l('unavailable'));
          }
        }}
      >
        {c.l('offlineSave')}
      </button>
      {message && <Notice>{message}</Notice>}
    </section>
  );
}

const shiftDay = (day: string, back: number) => {
  const d = new Date(day + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - back);
  return d.toISOString().slice(0, 10);
};
const toTaka = (paisa: string) =>
  paisa
    ? String(BigInt(paisa) / 100n) +
      (BigInt(paisa) % 100n
        ? '.' + String(BigInt(paisa) % 100n).padStart(2, '0')
        : '')
    : '';

/** Chooses the wallet the speaker named, else their only or first cash wallet. */
function pickWallet(w: Workspace, hint?: string) {
  const wallets = w.wallets.filter((x) => !x.archived);
  const provider = (id: string | null) => w.providers.find((p) => p.id === id);
  if (hint) {
    const byCode = wallets.find((x) => provider(x.provider_id)?.code === hint);
    const byKind = wallets.find((x) => provider(x.provider_id)?.kind === hint);
    const byType = wallets.find((x) => x.type === hint);
    const found = byCode ?? byType ?? byKind;
    if (found) return found.id;
  }
  if (wallets.length === 1) return wallets[0]!.id;
  return (
    wallets.find((x) => provider(x.provider_id)?.kind === 'cash')?.id ??
    wallets[0]?.id ??
    ''
  );
}
function pickCategory(w: Workspace, intent: string, topic?: string) {
  const options = w.categories.filter((x) => x.kind === intent);
  if (options.length === 1) return options[0]!.id;
  if (!topic) return '';
  const names = topicNames[topic] ?? [];
  return (
    options.find((x) =>
      [x.name, x.name_en, x.name_bn]
        .filter(Boolean)
        .some((n) => names.some((k) => n!.toLowerCase().includes(k))),
    )?.id ?? ''
  );
}

export function Smart({
  c,
  w,
  locale,
  token,
  send,
  user,
  autoStart,
  onClose,
  onSaved,
}: FinanceProps & {
  autoStart?: boolean;
  onClose?: () => void;
  onSaved?: (count: number) => void;
}) {
  const [stage, setStage] = useState<
    'idle' | 'listening' | 'reading' | 'review'
  >('idle');
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState(() => readText(user));
  const [interim, setInterim] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState('');
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [assistant, setAssistant] = useState(false);
  const [saving, setSaving] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [addingWallet, setAddingWallet] = useState(false);
  const hasWallet = w.wallets.some((x) => !x.archived);
  useEffect(() => {
    if (!hasWallet) return;
    setRows((all) =>
      all.some((row) => !row.wallet)
        ? all.map((row) =>
            row.wallet ? row : { ...row, wallet: pickWallet(w) },
          )
        : all,
    );
  }, [hasWallet, w]);
  async function addCashWallet() {
    const cash =
      w.providers.find((p) => p.kind === 'cash' && p.active !== false) ??
      w.providers.find((p) => p.kind === 'cash');
    if (!cash) return;
    setAddingWallet(true);
    try {
      await send(
        '/api/v1/ledger',
        {
          type: 'wallet',
          provider: cash.id,
          name: catalogName(cash, locale),
          opening: '0',
          date: today(),
        },
        crypto.randomUUID(),
      );
    } catch (e) {
      setError(localError(e, c));
    } finally {
      setAddingWallet(false);
    }
  }
  const recognition = useRef<Recognition | null>(null);
  const heard = useRef('');
  useEffect(() => () => recognition.current?.abort(), []);
  useEffect(() => {
    if (stage !== 'listening') return;
    setSeconds(0);
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [stage]);
  useEffect(() => {
    if (!autoStart) return;
    // Deferred so a development double-mount cannot start and abort the microphone.
    const timer = setTimeout(speak, 0);
    return () => clearTimeout(timer);
    // speak only reads state that is fresh on this first render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  // People speak to TakaFlow in Bangla, whatever language the screens are in.
  // The Bangla recognizer also writes numbers and common English words.
  const language = 'bn-BD';

  function finish(spoken: string) {
    const said = spoken.trim().slice(0, 4000);
    setInterim('');
    if (!said) {
      setStage('idle');
      setError(c.l('nothingHeard'));
      return;
    }
    setText(said);
    void parse(said);
  }

  function speak() {
    setError('');
    setRows([]);
    heard.current = '';
    if (native) {
      setStage('listening');
      void AndroidSpeech.recognize({ language }).then(
        ({ transcript }) => finish(transcript ?? ''),
        () => {
          setStage('idle');
          setError(c.l('speechUnavailable'));
        },
      );
      return;
    }
    const scope = window as unknown as {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const Speech = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
    if (!Speech) {
      setTyping(true);
      setError(c.l('speechUnavailable'));
      return;
    }
    try {
      recognition.current?.abort();
      const mic = new Speech();
      recognition.current = mic;
      mic.lang = language;
      mic.continuous = true;
      mic.interimResults = true;
      let cancelled = false;
      mic.onresult = (e) => {
        let final = '';
        let pending = '';
        for (const result of Array.from(e.results)) {
          const part = result[0]?.transcript ?? '';
          if (result.isFinal === false) pending += part + ' ';
          else final += part + ' ';
        }
        heard.current = final.trim();
        setInterim((final + pending).trim());
      };
      mic.onerror = (event) => {
        if (event.error === 'aborted') cancelled = true;
        else if (event.error !== 'no-speech') setError(c.l('speechError'));
      };
      mic.onend = () => {
        if (recognition.current !== mic) return;
        recognition.current = null;
        if (cancelled) {
          setStage('idle');
          setInterim('');
          return;
        }
        finish(heard.current || '');
      };
      setStage('listening');
      mic.start();
    } catch {
      recognition.current = null;
      setStage('idle');
      setError(c.l('speechError'));
    }
  }
  function stop() {
    const mic = recognition.current;
    if (mic?.stop) mic.stop();
    else mic?.abort();
  }
  function cancel() {
    recognition.current?.abort();
    setStage('idle');
    setInterim('');
  }

  async function parse(input = text) {
    setStage('reading');
    try {
      const draft = await request<{ items: Parsed[]; date: string }>(
        token,
        '/api/v1/smart',
        { text: input, assistant },
      );
      const base = draft.date || today();
      const next = draft.items
        .filter((item) => item.amount || item.note)
        .map((item) => {
          const intent = item.intent || 'expense';
          return {
            note: item.note,
            amount: toTaka(item.amount),
            intent,
            wallet: pickWallet(w, item.wallet),
            category: pickCategory(w, intent, item.topic),
            date: item.daysAgo ? shiftDay(base, item.daysAgo) : base,
          };
        });
      setKey(crypto.randomUUID());
      if (!next.some((row) => row.amount)) {
        setRows(next);
        setError(c.l('noAmountFound'));
      } else setError('');
      setRows(next);
      setStage(next.length ? 'review' : 'idle');
    } catch (e) {
      setStage('idle');
      setTyping(true);
      setError(localError(e, c));
    }
  }

  function update(i: number, patch: Partial<Row>) {
    setRows((all) =>
      all.map((row, j) => {
        if (j !== i) return row;
        const next = { ...row, ...patch };
        if (patch.intent && patch.intent !== row.intent) next.category = '';
        return next;
      }),
    );
    setKey(crypto.randomUUID());
  }

  const complete = (row: Row) => {
    try {
      toPaisa(row.amount);
    } catch {
      return false;
    }
    return Boolean(row.wallet && row.category && row.intent && row.date);
  };
  const ready = rows.length > 0 && rows.every(complete);

  async function save() {
    setSaving(true);
    try {
      await send(
        '/api/v1/ledger',
        {
          type: 'entries',
          items: rows.map((row) => ({
            intent: row.intent,
            amount: toPaisa(row.amount),
            wallet: row.wallet,
            category: row.category,
            note: row.note,
            date: row.date,
          })),
        },
        key,
      );
      const count = rows.length;
      setRows([]);
      setText('');
      setStage('idle');
      try {
        localStorage.removeItem(textKey(user));
      } catch {}
      onSaved?.(count);
    } catch (e) {
      setError(localError(e, c));
    } finally {
      setSaving(false);
    }
  }

  const count = (n: number) => new Intl.NumberFormat(locale).format(n);
  const clock = `${count(Math.floor(seconds / 60))}:${count(seconds % 60).padStart(2, count(0))}`;

  if (stage === 'listening' || stage === 'reading')
    return (
      <div
        className="tf-listen"
        role="dialog"
        aria-modal="true"
        aria-label={c.l('listening')}
      >
        <div className="tf-listen-top">
          <span>বাংলা</span>
          <button type="button" onClick={cancel} aria-label={c.l('closeVoice')}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <p className="tf-listen-hint" aria-live="polite">
          {stage === 'reading' ? c.l('understanding') : c.l('speakNaturally')}
        </p>
        <p className="tf-listen-words">
          {interim || text || voiceExamples[1]}
        </p>
        {stage === 'listening' && (
          <>
            <span className="tf-listen-clock">{clock}</span>
            <div className="tf-listen-wave" aria-hidden="true">
              {[
                6, 10, 18, 28, 40, 30, 48, 36, 22, 44, 32, 18, 38, 46, 28, 16,
                10, 22, 34, 18, 8,
              ].map((h, i) => (
                <span
                  key={i}
                  style={{ height: h, animationDelay: `${(i % 7) * 90}ms` }}
                />
              ))}
            </div>
            <button
              type="button"
              className="tf-listen-stop"
              onClick={stop}
              aria-label={c.l('stopListening')}
              disabled={native}
            >
              <Stop size={34} weight="fill" aria-hidden="true" />
            </button>
            <span className="tf-listen-foot">{c.l('stopWhenDone')}</span>
          </>
        )}
      </div>
    );

  return (
    <section className="tf-smart">
      {stage === 'review' && rows.length > 0 ? (
        <div className="tf-review">
          <h2>{c.l('reviewTitle')}</h2>
          <p className="tf-review-hint">{c.l('reviewHint')}</p>
          {text && <blockquote className="tf-quote">“{text}”</blockquote>}
          <ol className="tf-review-list">
            {rows.map((row, i) => {
              const amountOk = (() => {
                try {
                  toPaisa(row.amount);
                  return true;
                } catch {
                  return false;
                }
              })();
              return (
                <li
                  key={i}
                  className="tf-review-item"
                  data-incomplete={!complete(row)}
                >
                  <TopicIcon text={row.note} intent={row.intent} />
                  <div className="tf-review-main">
                    <input
                      className="tf-review-note"
                      aria-label={c.t('note')}
                      value={row.note}
                      maxLength={1000}
                      onChange={(e) => update(i, { note: e.target.value })}
                    />
                    <div className="tf-review-chips">
                      <select
                        aria-label={c.t('kind')}
                        value={row.intent}
                        onChange={(e) => update(i, { intent: e.target.value })}
                      >
                        <option value="expense">{c.t('expense')}</option>
                        <option value="income">{c.t('income')}</option>
                      </select>
                      <select
                        aria-label={c.t('category')}
                        value={row.category}
                        data-empty={!row.category}
                        onChange={(e) =>
                          update(i, { category: e.target.value })
                        }
                      >
                        <option value="">{c.t('category')}</option>
                        <Options
                          items={w.categories
                            .filter((x) => x.kind === row.intent)
                            .map((x) => ({
                              ...x,
                              name: catalogName(x, locale),
                            }))}
                        />
                      </select>
                      <select
                        aria-label={c.t('wallet')}
                        value={row.wallet}
                        data-empty={!row.wallet}
                        onChange={(e) => update(i, { wallet: e.target.value })}
                      >
                        <option value="">{c.t('wallet')}</option>
                        <Options items={walletOptions(w.wallets)} />
                      </select>
                      <input
                        type="date"
                        aria-label={c.t('date')}
                        value={row.date}
                        onChange={(e) => update(i, { date: e.target.value })}
                      />
                    </div>
                    {!amountOk && (
                      <small className="tf-review-need">
                        {c.l('amountMissing')}
                      </small>
                    )}
                  </div>
                  <div className="tf-review-side">
                    <label className="tf-amount" data-empty={!amountOk}>
                      <span aria-hidden="true">৳</span>
                      <input
                        aria-label={c.t('amount')}
                        inputMode="decimal"
                        value={row.amount}
                        onChange={(e) => update(i, { amount: e.target.value })}
                      />
                    </label>
                    <button
                      type="button"
                      className="tf-review-remove"
                      aria-label={c.l('removeEntry')}
                      onClick={() => {
                        setRows((all) => all.filter((_, j) => j !== i));
                        setKey(crypto.randomUUID());
                      }}
                    >
                      <Trash size={16} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
          {error && <Notice kind="error">{error}</Notice>}
          {!hasWallet ? (
            <div className="tf-need-wallet">
              <WalletIcon size={22} aria-hidden="true" />
              <p>{c.l('needWalletFirst')}</p>
              <button
                type="button"
                className="primary"
                disabled={addingWallet}
                onClick={() => void addCashWallet()}
              >
                {c.l('addCashWallet')}
              </button>
            </div>
          ) : (
            !ready && (
              <p className="tf-review-need">
                {[
                  rows.some((row) => !row.wallet) && c.l('pickWallet'),
                  rows.some((row) => !row.category) && c.l('pickCategory'),
                ]
                  .filter(Boolean)
                  .join(' · ') || c.l('needsDetail')}
              </p>
            )
          )}
          <button
            type="button"
            className="primary tf-cta"
            disabled={!ready || saving}
            onClick={() => void save()}
          >
            <Check size={20} weight="bold" aria-hidden="true" />
            {c.l('saveEntries')} ({count(rows.length)})
          </button>
          <button type="button" className="tf-ghost" onClick={speak}>
            {c.l('sayAgain')}
          </button>
        </div>
      ) : (
        <div className="tf-smart-start">
          <button
            type="button"
            className="tf-smart-mic"
            aria-label={c.b('voice')}
            onClick={speak}
          >
            <Microphone size={40} weight="fill" aria-hidden="true" />
          </button>
          <h2>{c.l('speakTransaction')}</h2>
          <p>{c.l('voiceBanglaHint')}</p>
          <div className="tf-voice-tips">
            <span>{c.l('trySaying')}</span>
            <ul>
              {voiceExamples.map((example) => (
                <li key={example}>
                  <button
                    type="button"
                    lang="bn"
                    onClick={() => {
                      setText(example);
                      void parse(example);
                    }}
                  >
                    “{example}”
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {error && <Notice kind="error">{error}</Notice>}
          {!typing ? (
            <button
              type="button"
              className="tf-ghost"
              onClick={() => setTyping(true)}
            >
              <PencilSimple size={18} aria-hidden="true" />
              {c.l('typeInstead')}
            </button>
          ) : (
            <div className="tf-smart-type">
              <Field label={c.b('transcript')}>
                <textarea
                  value={text}
                  maxLength={4000}
                  onChange={(e) => setText(e.target.value)}
                />
              </Field>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={assistant}
                  onChange={(event) => setAssistant(event.target.checked)}
                />
                {c.l('assistantConsent')}
              </label>
              <button
                className="primary"
                disabled={!text.trim()}
                onClick={() => void parse()}
              >
                {c.l('parse')}
              </button>
            </div>
          )}
          {onClose && (
            <button type="button" className="tf-ghost" onClick={onClose}>
              {c.t('cancel')}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
