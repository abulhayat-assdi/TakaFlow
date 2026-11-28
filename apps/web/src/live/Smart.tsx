import { registerPlugin } from '@capacitor/core';
import { useEffect, useRef, useState } from 'react';
import { Field, Notice } from '../demo/components';
import { native, request } from './client';
import {
  Form,
  Input,
  Options,
  amount,
  catalogName,
  value,
  type FinanceProps,
} from './Finance';
import { localError, type Copy } from './copy';
const AndroidSpeech = registerPlugin<{
  recognize(input: { language: string }): Promise<{ transcript: string }>;
}>('SmartSpeech');
type Recognition = {
  lang: string;
  onresult:
    | ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
    | null;
  onerror: (() => void) | null;
  start: () => void;
  abort: () => void;
};
type Item = { note: string; amount: string; intent: string };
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
export function Smart({ c, w, locale, token, send, user }: FinanceProps) {
  const [text, setText] = useState(() => readText(user));
  const [rows, setRows] = useState<Item[]>([]);
  const [error, setError] = useState('');
  const [date, setDate] = useState('');
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [assistant, setAssistant] = useState(false);
  const recognition = useRef<Recognition | null>(null);
  useEffect(() => () => recognition.current?.abort(), []);
  function speak() {
    if (native) {
      void AndroidSpeech.recognize({
        language: locale === 'bn' ? 'bn-BD' : 'en-BD',
      }).then(
        ({ transcript }) => {
          if (transcript) {
            setText(transcript.slice(0, 4000));
            setRows([]);
          }
          setError('');
        },
        () => setError(c.l('speechUnavailable')),
      );
      return;
    }
    const scope = window as unknown as {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const Speech = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
    if (!Speech) {
      setError(c.l('speechUnavailable'));
      return;
    }
    try {
      recognition.current?.abort();
      const mic = new Speech();
      recognition.current = mic;
      mic.lang = locale === 'bn' ? 'bn-BD' : 'en-BD';
      mic.onresult = (e) => {
        setText(Array.from(e.results, (r) => r[0]?.transcript ?? '').join(' '));
        setRows([]);
        setError('');
      };
      mic.onerror = () => setError(c.l('speechError'));
      mic.start();
    } catch {
      setError(c.l('speechError'));
    }
  }
  const [kinds, setKinds] = useState<string[]>([]);
  async function parse() {
    try {
      const draft = await request<{ items: Item[]; date: string }>(
        token,
        '/api/v1/smart',
        { text, assistant },
      );
      setRows(draft.items);
      setKinds(draft.items.map((r) => r.intent));
      setDate(draft.date);
      setKey(crypto.randomUUID());
      setError('');
    } catch (e) {
      setError(localError(e, c));
    }
  }
  async function post(f: FormData) {
    await send(
      '/api/v1/ledger',
      {
        type: 'entries',
        items: rows.map((_, i) => ({
          intent: kinds[i],
          amount: amount(f.get('amount' + i)),
          wallet: value(f, 'wallet' + i),
          category: value(f, 'category' + i),
          note: value(f, 'note' + i),
          date: value(f, 'date' + i),
        })),
      },
      key,
    );
    setRows([]);
    setText('');
    try {
      localStorage.removeItem(textKey(user));
    } catch {}
  }
  return (
    <section>
      <h2>
        {c.t('manualEntry')} · {c.b('smart')}
      </h2>
      <Field label={c.b('transcript')}>
        <textarea
          value={text}
          maxLength={4000}
          onChange={(e) => {
            setText(e.target.value);
            setRows([]);
          }}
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
      <div className="actions">
        <button onClick={speak}>{c.b('voice')}</button>
        <button onClick={() => recognition.current?.abort()}>
          {c.t('cancel')}
        </button>
        <button
          className="primary"
          disabled={!text.trim()}
          onClick={() => void parse()}
        >
          {c.l('parse')}
        </button>
      </div>
      {error && <Notice kind="error">{error}</Notice>}
      {rows.length > 0 && (
        <Form c={c} submit={post} button={c.l('post')}>
          <p>{c.l('reviewNeeded')}</p>
          {rows.map((r, i) => (
            <fieldset
              className="review-card"
              key={i}
              onChange={() => setKey(crypto.randomUUID())}
            >
              <legend>{new Intl.NumberFormat(locale).format(i + 1)}</legend>
              <Field label={c.t('kind')}>
                <select
                  required
                  value={kinds[i]}
                  onChange={(e) =>
                    setKinds(
                      kinds.map((x, j) => (j === i ? e.target.value : x)),
                    )
                  }
                >
                  <option value="">—</option>
                  <option value="expense">{c.t('expense')}</option>
                  <option value="income">{c.t('income')}</option>
                </select>
              </Field>
              <Input
                name={'note' + i}
                label={c.t('note')}
                value={r.note}
                required={false}
              />
              <Input
                name={'amount' + i}
                label={c.t('amount')}
                value={
                  r.amount
                    ? String(BigInt(r.amount) / 100n) +
                      '.' +
                      String(BigInt(r.amount) % 100n).padStart(2, '0')
                    : ''
                }
              />
              <Input
                name={'date' + i}
                label={c.t('date')}
                value={date}
                type="date"
              />
              <Field label={c.t('wallet')}>
                <select required name={'wallet' + i}>
                  <option value="">—</option>
                  <Options items={w.wallets.filter((x) => !x.archived)} />
                </select>
              </Field>
              <Field label={c.t('category')}>
                <select key={kinds[i]} required name={'category' + i}>
                  <option value="">—</option>
                  <Options
                    items={w.categories
                      .filter((x) => x.kind === kinds[i])
                      .map((x) => ({ ...x, name: catalogName(x, locale) }))}
                  />
                </select>
              </Field>
            </fieldset>
          ))}
        </Form>
      )}
    </section>
  );
}
