import React, { useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import Input from './ui/Input';
import Button from './ui/Button';
import { IMAGE_TYPES, uploadImage } from '../lib/uploadImage';
import { useT } from '../i18n';

/** A picture field: choose a photo from the gallery or computer, or paste a link. */
export default function ImageField({
  label,
  value,
  onValue,
  hint,
  placeholder = 'https://…',
}: {
  label: string;
  value: string;
  onValue: (value: string) => void;
  hint?: string;
  placeholder?: string;
}) {
  const { t } = useT();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      onValue(await uploadImage(file));
    } catch (err) {
      const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? (err as Error).message;
      setError(t(message));
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <Input label={label} type="url" placeholder={placeholder} value={value} hint={hint} onChange={(e) => onValue(e.target.value)} />
      <div className="flex items-center gap-2">
        <input ref={fileInput} type="file" accept={IMAGE_TYPES.join(',')} className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        <Button type="button" size="sm" variant="ghost" loading={busy} onClick={() => fileInput.current?.click()}>
          <ImagePlus className="w-4 h-4" /> {t('Choose photo')}
        </Button>
        {value && (
          <>
            <img src={value} alt="" className="w-9 h-9 rounded-lg object-cover border border-gray-200" />
            <button type="button" aria-label={t('Remove photo')} onClick={() => onValue('')} className="text-gray-400 hover:text-red-600">
              <X className="w-4 h-4" />
            </button>
          </>
        )}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
