"use client";

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import EditorialStyles from './EditorialStyles';
import { downloadTemplate, saveApplication, type RoleKind } from '@/lib/role-workspace';

export type OnboardingField = {
  name: string;
  label: string;
  placeholder?: string;
  type?: string;
  as?: 'input' | 'textarea';
  rows?: number;
  required?: boolean;
};

type RoleOnboardingPageProps = {
  role: RoleKind;
  dashboardPath: string;
  eyebrow: string;
  title: string;
  intro: string;
  bullets: string[];
  templateFileType: 'application';
  templateSheetName?: string;
  templateName: string;
  fields: OnboardingField[];
};

export default function RoleOnboardingPage({
  role,
  dashboardPath,
  eyebrow,
  title,
  intro,
  bullets,
  templateFileType,
  templateName,
  fields,
}: RoleOnboardingPageProps) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [details, setDetails] = useState<Record<string, string>>({});

  const fieldList = useMemo(() => fields, [fields]);

  const handleChange = (name: string, value: string) => {
    setDetails((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);

    const nextDetails: Record<string, string> = {};
    const formData = new FormData(event.currentTarget);
    let hasError = false;

    for (const field of fieldList) {
      const value = String(formData.get(field.name) || '').trim();
      nextDetails[field.name] = value;
      if ((field.required ?? true) && !value) {
        hasError = true;
      }
    }

    if (hasError) {
      setError('Please fill the required details before continuing.');
      setSaving(false);
      return;
    }

    const application = saveApplication(role, nextDetails);
    setDetails(nextDetails);
    setError('');
    setSaving(false);
    router.push(dashboardPath + `?application=${application.id}`);
  };

  return (
    <main className="jk-app">
      <EditorialStyles />
      <div className="jk-shell">
        <section className="jk-left">
          <div className="jk-leftContent">
            <div className="jk-eyebrow">{eyebrow}</div>
            <h1 className="jk-title">{title}</h1>
            <p className="jk-copy">{intro}</p>
            <div className="jk-grid" style={{ gap: '0.85rem' }}>
              {bullets.map((item) => (
                <div key={item} className="jk-cardDark" style={{ padding: '0.9rem 1rem' }}>
                  <div className="jk-pill" style={{ background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.86)', borderColor: 'rgba(255,255,255,0.1)' }}>
                    {item}
                  </div>
                </div>
              ))}
            </div>
            <button type="button" className="jk-buttonSecondary" onClick={() => downloadTemplate(role, templateFileType)}>
              Download Excel template
            </button>
          </div>
        </section>

        <section className="jk-right">
          <div className="jk-card jk-formCard">
            <div className="jk-eyebrowDark">Quick start</div>
            <h2 className="jk-titleStrong" style={{ marginTop: '0.85rem' }}>Fill in your details</h2>
            <p className="jk-copyDark" style={{ marginTop: '0.85rem' }}>
              This collects the basic information needed to create your dashboard. No social links, no site review.
            </p>

            <form onSubmit={handleSubmit} style={{ marginTop: '1.5rem' }}>
              <div className="jk-grid2">
                {fieldList.map((field) => (
                  <label key={field.name} className="jk-field" style={{ gridColumn: field.as === 'textarea' ? '1 / -1' : 'auto' }}>
                    <span className="jk-label">{field.label}</span>
                    {field.as === 'textarea' ? (
                      <textarea
                        name={field.name}
                        rows={field.rows ?? 4}
                        className="jk-textarea"
                        placeholder={field.placeholder}
                        value={details[field.name] ?? ''}
                        onChange={(event) => handleChange(field.name, event.target.value)}
                      />
                    ) : (
                      <input
                        name={field.name}
                        type={field.type ?? 'text'}
                        className="jk-input"
                        placeholder={field.placeholder}
                        value={details[field.name] ?? ''}
                        onChange={(event) => handleChange(field.name, event.target.value)}
                      />
                    )}
                  </label>
                ))}
              </div>

              {error && <div style={{ marginTop: '1rem', color: '#b45309', fontSize: '0.9rem' }}>{error}</div>}

              <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap', marginTop: '1.5rem' }}>
                <button type="submit" className="jk-button" disabled={saving}>
                  {saving ? 'Saving...' : 'Create dashboard'}
                </button>
                <button type="button" className="jk-buttonSecondary" onClick={() => downloadTemplate(role, templateFileType)}>
                  Download Excel template
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
