"use client";

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import EditorialStyles from './EditorialStyles';
import {
  createItemId,
  downloadTemplate,
  fileToDataUrl,
  getDefaultApplication,
  readApplication,
  readItems,
  saveItems,
  type ListingStatus,
  type RoleKind,
  type WorkspaceItem,
} from '@/lib/role-workspace';

export type DashboardField = {
  name: string;
  label: string;
  placeholder?: string;
  type?: string;
  as?: 'input' | 'textarea' | 'file' | 'select';
  rows?: number;
  required?: boolean;
  options?: Array<{ label: string; value: string }>;
};

type RoleDashboardPageProps = {
  role: RoleKind;
  title: string;
  intro: string;
  backPath: string;
  applicationPath: string;
  templateType: 'listing';
  templateButtonLabel: string;
  statusLabel: string;
  itemKindLabel: string;
  fields: DashboardField[];
};

const statusTone: Record<ListingStatus, string> = {
  draft: 'jk-statusDraft',
  pending: 'jk-statusPending',
  approved: 'jk-statusApproved',
  published: 'jk-statusPublished',
};

function seedIfNeeded(role: RoleKind) {
  if (typeof window === 'undefined') return;
  const existing = window.localStorage.getItem(role === 'designer' ? 'jk-designer-listings' : 'jk-affiliate-listings');
  if (!existing) {
    saveItems(role, readItems(role));
  }
}

export default function RoleDashboardPage({
  role,
  title,
  intro,
  backPath,
  applicationPath,
  templateType,
  templateButtonLabel,
  statusLabel,
  itemKindLabel,
  fields,
}: RoleDashboardPageProps) {
  const [application, setApplication] = useState(readApplication(role) || getDefaultApplication(role));
  const [items, setItems] = useState<WorkspaceItem[]>([]);
  const [tab, setTab] = useState<'all' | ListingStatus>('all');
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    seedIfNeeded(role);
    setApplication(readApplication(role) || getDefaultApplication(role));
    setItems(readItems(role));
  }, [role]);

  const visibleItems = useMemo(() => {
    if (tab === 'all') return items;
    return items.filter((item) => item.status === tab);
  }, [items, tab]);

  const counts = useMemo(() => ({
    all: items.length,
    draft: items.filter((item) => item.status === 'draft').length,
    pending: items.filter((item) => item.status === 'pending').length,
    published: items.filter((item) => item.status === 'published').length,
  }), [items]);

  const setField = (name: string, value: string) => {
    setValues((current) => ({ ...current, [name]: value }));
  };

  const handleUpload = async (name: string, file?: File | null) => {
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    setValues((current) => ({ ...current, [name]: dataUrl }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');

    const formData = new FormData(event.currentTarget);
    const item: Partial<WorkspaceItem> = {
      id: createItemId(role),
      status: (String(formData.get('status') || 'draft') as ListingStatus) || 'draft',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      sources: [],
      details: [],
    };

    const titleValue = String(formData.get('title') || '').trim();
    const categoryValue = String(formData.get('category') || '').trim();
    const imageValue = String(formData.get('image') || '').trim();
    const priceValue = String(formData.get('price') || '').trim();
    const subtitleValue = String(formData.get('subtitle') || '').trim();
    const sourcesValue = String(formData.get('sources') || '').trim();
    const detail1 = String(formData.get('detail1') || '').trim();
    const detail2 = String(formData.get('detail2') || '').trim();
    const detail3 = String(formData.get('detail3') || '').trim();
    const note = String(formData.get('note') || '').trim();

    if (!titleValue || !categoryValue || !imageValue) {
      setError('Title, category, and image are required.');
      setSaving(false);
      return;
    }

    item.title = titleValue;
    item.category = categoryValue;
    item.image = imageValue;
    item.price = priceValue;
    item.subtitle = subtitleValue || note;
    item.sources = sourcesValue ? sourcesValue.split(',').map((source) => source.trim()).filter(Boolean) : [];
    item.details = [detail1, detail2, detail3].filter(Boolean);

    const nextItems = [item as WorkspaceItem, ...items];
    saveItems(role, nextItems);
    setItems(nextItems);
    setValues({});
    setSaving(false);
    (event.target as HTMLFormElement).reset();
  };

  const applicationData = application?.data || getDefaultApplication(role).data;

  return (
    <main className="jk-app">
      <EditorialStyles />
      <div className="jk-shell">
        <section className="jk-left">
          <div className="jk-leftContent">
            <div className="jk-eyebrow">{role === 'designer' ? 'Designer dashboard' : 'Affiliate dashboard'}</div>
            <h1 className="jk-title">{title}</h1>
            <p className="jk-copy">{intro}</p>

            <div className="jk-grid2">
              <div className="jk-cardDark" style={{ padding: '1rem' }}>
                <div className="jk-pill">{statusLabel}: {application?.status || 'pending'}</div>
                <div style={{ marginTop: '0.85rem', fontFamily: 'var(--serif)', fontSize: '1.45rem', lineHeight: 1.05 }}>{applicationData.brandName || applicationData.fullName || 'Your profile'}</div>
                <div className="jk-copy" style={{ marginTop: '0.85rem', fontSize: '0.9rem' }}>
                  {applicationData.about || 'Your dashboard profile will appear here once the onboarding form is completed.'}
                </div>
              </div>
              <div className="jk-cardDark" style={{ padding: '1rem' }}>
                <div className="jk-pill">Ready to upload</div>
                <div className="jk-copy" style={{ marginTop: '0.85rem', fontSize: '0.9rem' }}>
                  Use the GUI form below or download the Excel template and bulk fill the required fields.
                </div>
              </div>
            </div>

            <div className="jk-grid3">
              <div className="jk-stat"><div className="jk-statValue">{counts.all}</div><div className="jk-statLabel">All {itemKindLabel}</div></div>
              <div className="jk-stat"><div className="jk-statValue">{counts.pending}</div><div className="jk-statLabel">Pending</div></div>
              <div className="jk-stat"><div className="jk-statValue">{counts.published}</div><div className="jk-statLabel">Published</div></div>
            </div>

            <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap' }}>
              <Link href={backPath} className="jk-buttonSecondary">Back to details</Link>
              <button type="button" className="jk-buttonSecondary" onClick={() => downloadTemplate(role, templateType)}>
                {templateButtonLabel}
              </button>
            </div>
          </div>
        </section>

        <section className="jk-right">
          <div className="jk-card jk-formCard">
            <div className="jk-eyebrowDark">Workspace</div>
            <h2 className="jk-titleStrong" style={{ marginTop: '0.85rem' }}>Add a new {itemKindLabel.slice(0, -1)}</h2>
            <p className="jk-copyDark" style={{ marginTop: '0.85rem' }}>
              Published items appear here first. They stay in the dashboard until admin approval changes the status.
            </p>

            <div className="jk-tabBar" style={{ marginTop: '1.2rem' }}>
              {(['all', 'draft', 'pending', 'published'] as const).map((value) => (
                <button key={value} type="button" className={`jk-tab${tab === value ? ' jk-tabActive' : ''}`} onClick={() => setTab(value)}>
                  {value} ({counts[value]})
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit}>
              <div className="jk-grid2">
                {fields.map((field) => {
                  if (field.as === 'file') {
                    return (
                      <label key={field.name} className="jk-field" style={{ gridColumn: '1 / -1' }}>
                        <span className="jk-label">{field.label}</span>
                        <input
                          type="file"
                          className="jk-input"
                          accept="image/*"
                          onChange={async (event) => {
                            await handleUpload(field.name, event.target.files?.[0] || null);
                          }}
                        />
                        <input type="hidden" name={field.name} value={values[field.name] || ''} readOnly />
                        {values[field.name] && (
                          <div style={{ marginTop: '0.7rem', borderRadius: '1rem', overflow: 'hidden', maxWidth: 240 }}>
                            <img src={values[field.name]} alt="preview" style={{ width: '100%', display: 'block' }} />
                          </div>
                        )}
                      </label>
                    );
                  }

                  return (
                    <label key={field.name} className="jk-field" style={{ gridColumn: field.as === 'textarea' ? '1 / -1' : 'auto' }}>
                      <span className="jk-label">{field.label}</span>
                      {field.as === 'textarea' ? (
                        <textarea
                          name={field.name}
                          rows={field.rows ?? 3}
                          className="jk-textarea"
                          placeholder={field.placeholder}
                        />
                      ) : field.as === 'select' ? (
                        <select name={field.name} className="jk-select" defaultValue={field.options?.[0]?.value || 'draft'}>
                          {(field.options || []).map((option) => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                          ))}
                        </select>
                      ) : (
                        <input name={field.name} type={field.type ?? 'text'} className="jk-input" placeholder={field.placeholder} defaultValue={values[field.name] ?? ''} />
                      )}
                    </label>
                  );
                })}
              </div>

              {error && <div style={{ marginTop: '1rem', color: '#b45309', fontSize: '0.9rem' }}>{error}</div>}

              <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap', marginTop: '1.5rem' }}>
                <button type="submit" className="jk-button" disabled={saving}>
                  {saving ? 'Saving...' : `Add ${itemKindLabel.slice(0, -1)}`}
                </button>
                <button type="button" className="jk-buttonSecondary" onClick={() => downloadTemplate(role, templateType)}>
                  {templateButtonLabel}
                </button>
              </div>
            </form>
          </div>

          <div className="jk-card jk-formCard" style={{ marginTop: '1rem' }}>
            <div className="jk-eyebrowDark">{itemKindLabel}</div>
            <div className="jk-grid" style={{ marginTop: '1rem' }}>
              {visibleItems.map((item) => (
                <article key={item.id} className="jk-listingCard">
                  <div className="jk-listingImage">
                    <img src={item.image} alt={item.title} />
                    <div className="jk-listingOverlay" />
                    <span className={`jk-status ${statusTone[item.status]}`} style={{ position: 'absolute', left: 14, top: 14, zIndex: 1 }}>
                      {item.status}
                    </span>
                    <span className="jk-status" style={{ position: 'absolute', right: 14, top: 14, zIndex: 1 }}>
                      {item.category}
                    </span>
                  </div>
                  <div className="jk-listingBody">
                    <div className="jk-listingTopRow">
                      <div>
                        <h3 className="jk-listingTitle">{item.title}</h3>
                        <div className="jk-listingSubtitle">{item.subtitle || item.details[0] || 'Ready to publish'}</div>
                      </div>
                      {item.price && <div className="jk-titleStrong" style={{ fontSize: '1.35rem' }}>{item.price}</div>}
                    </div>
                    <div className="jk-chipRow">
                      {item.sources.map((source) => <span key={source} className="jk-chip">{source}</span>)}
                      {item.details.map((detail) => <span key={detail} className="jk-chip">{detail}</span>)}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
