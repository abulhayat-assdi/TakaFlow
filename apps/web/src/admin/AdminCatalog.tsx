import { useState, type FormEvent } from 'react';
import { Plus, Pencil, Archive, RotateCcw, Landmark, Tags } from 'lucide-react';
import { useDemo } from '../demo/DemoProvider';
import { Modal, Notice, Field, ProviderMark } from '../demo/components';
import { errorText, type Translate } from '../demo/locale';
import type {
  Language,
  Provider,
  Category,
  CategoryKind,
  ProviderKind,
} from '../../../../packages/shared/src/saas/model';
export function AdminCatalog({
  type,
  locale,
  t,
}: {
  type: 'providers' | 'categories';
  locale: Language;
  t: Translate;
}) {
  const { state, act } = useDemo();
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [editing, setEditing] = useState<Provider | Category | 'new' | null>(
    null,
  );
  const [message, setMessage] = useState('');
  const records =
    type === 'providers'
      ? state.providers
      : state.categories.filter((c) => c.ownerId === null && c.kind === kind);
  function toggle(item: Provider | Category) {
    const error =
      type === 'providers'
        ? act({
            type: 'provider.save',
            provider: { ...(item as Provider), active: !item.active },
          })
        : act({
            type: 'category.save',
            category: { ...(item as Category), active: !item.active },
            actor: 'admin',
            userId: 'operator',
          });
    setMessage(error ? errorText(error, t) : t('saved'));
  }
  return (
    <>
      <div className="admin-toolbar">
        <p>{t(type === 'providers' ? 'providerHint' : 'categoryHint')}</p>
        <button className="primary" onClick={() => setEditing('new')}>
          <Plus size={18} />
          {t(type === 'providers' ? 'addProvider' : 'addCategory')}
        </button>
      </div>
      {type === 'categories' && (
        <div className="saas-tabs">
          {(['expense', 'income'] as const).map((k) => (
            <button
              key={k}
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
            >
              {t(k)}
            </button>
          ))}
        </div>
      )}
      {message && <Notice>{message}</Notice>}
      <div className="catalog-grid">
        {records.map((item) => (
          <article
            className={`catalog-card ${item.active ? '' : 'is-archived'}`}
            key={item.id}
          >
            <div className="catalog-card-top">
              {type === 'providers' ? (
                <ProviderMark provider={item as Provider} />
              ) : (
                <span className="provider-mark">
                  <Tags size={22} />
                </span>
              )}
              <span
                className={`saas-badge ${item.active ? 'green' : 'neutral'}`}
              >
                {t(item.active ? 'active' : 'archived')}
              </span>
            </div>
            <h2>{item.name[locale]}</h2>
            <p>{item.name[locale === 'en' ? 'bn' : 'en']}</p>
            <span className="catalog-type">
              {type === 'providers' ? (
                <Landmark size={15} />
              ) : (
                <Tags size={15} />
              )}{' '}
              {t(item.kind)}
            </span>
            <div className="catalog-card-actions">
              <button
                onClick={() => setEditing(item)}
                aria-label={`${t('edit')} ${item.name[locale]}`}
              >
                <Pencil size={16} />
                {t('edit')}
              </button>
              <button
                onClick={() => toggle(item)}
                aria-label={`${t(item.active ? 'archive' : 'restore')} ${item.name[locale]}`}
              >
                {item.active ? <Archive size={16} /> : <RotateCcw size={16} />}{' '}
                {t(item.active ? 'archive' : 'restore')}
              </button>
            </div>
          </article>
        ))}
      </div>
      {editing && (
        <CatalogEditor
          key={editing === 'new' ? 'new' : editing.id}
          type={type}
          item={editing === 'new' ? null : editing}
          kind={kind}
          t={t}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setMessage(t('saved'));
          }}
        />
      )}
    </>
  );
}
function CatalogEditor({
  type,
  item,
  kind,
  t,
  onClose,
  onSaved,
}: {
  type: 'providers' | 'categories';
  item: Provider | Category | null;
  kind: CategoryKind;
  t: Translate;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { act } = useDemo();
  const [en, setEn] = useState(item?.name.en ?? '');
  const [bn, setBn] = useState(item?.name.bn ?? '');
  const [providerKind, setProviderKind] = useState<ProviderKind>(
    (item as Provider)?.kind ?? 'bank',
  );
  const [initials, setInitials] = useState((item as Provider)?.initials ?? '');
  const [logo, setLogo] = useState<string | null>(
    (item as Provider)?.logo ?? null,
  );
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  async function loadLogo(file: File | undefined) {
    if (!file) return;
    if (
      !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
      file.size > 250000
    ) {
      setError(t('logoError'));
      return;
    }
    setLoading(true);
    try {
      const bitmap = await createImageBitmap(file);
      if (bitmap.width > 4096 || bitmap.height > 4096) throw new Error();
      bitmap.close();
      const result = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      setLogo(result);
      setError('');
    } catch {
      setError(t('logoError'));
    } finally {
      setLoading(false);
    }
  }
  function save(e: FormEvent) {
    e.preventDefault();
    const id = item?.id ?? crypto.randomUUID();
    const name = { en, bn };
    const err =
      type === 'providers'
        ? act({
            type: 'provider.save',
            provider: {
              id,
              name,
              kind: providerKind,
              initials,
              logo,
              active: item?.active ?? true,
            },
          })
        : act({
            type: 'category.save',
            category: {
              id,
              name,
              kind: (item as Category)?.kind ?? kind,
              ownerId: null,
              active: item?.active ?? true,
            },
            actor: 'admin',
            userId: 'operator',
          });
    if (err) setError(errorText(err, t));
    else onSaved();
  }
  return (
    <Modal
      title={t(type === 'providers' ? 'addProvider' : 'addCategory')}
      onClose={onClose}
      t={t}
    >
      <form className="saas-form" onSubmit={save}>
        {error && <Notice kind="error">{error}</Notice>}
        <div className="form-columns">
          <Field label={t('englishName')}>
            <input
              required
              maxLength={80}
              value={en}
              onChange={(e) => setEn(e.target.value)}
            />
          </Field>
          <Field label={t('bengaliName')}>
            <input
              required
              maxLength={80}
              value={bn}
              onChange={(e) => setBn(e.target.value)}
            />
          </Field>
        </div>
        {type === 'providers' ? (
          <>
            <Field label={t('providerType')}>
              <select
                disabled={Boolean(item)}
                value={providerKind}
                onChange={(e) =>
                  setProviderKind(e.target.value as ProviderKind)
                }
              >
                {(['cash', 'mobile', 'bank'] as const).map((k) => (
                  <option key={k} value={k}>
                    {t(k)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('initials')}>
              <input
                required
                maxLength={4}
                value={initials}
                onChange={(e) => setInitials(e.target.value)}
              />
            </Field>
            <Field label={t('logo')}>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void loadLogo(e.target.files?.[0])}
              />
            </Field>
            <p>{t('logoHint')}</p>
            {logo && (
              <div className="logo-preview">
                <img src={logo} alt={en} />
                <button type="button" onClick={() => setLogo(null)}>
                  {t('removeLogo')}
                </button>
              </div>
            )}
          </>
        ) : (
          <p className="saas-badge">
            {t((item as Category)?.kind ?? kind)} · {t('global')}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" onClick={onClose}>
            {t('cancel')}
          </button>
          <button className="primary" disabled={loading}>
            {t('save')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
