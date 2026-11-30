'use client';

import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { Spinner } from './ui';
import { errMsg } from './utils';

const MAX_IMAGES = 10;

export function ImageManager({ images, onChange, max = MAX_IMAGES, disabled }: { images: string[]; onChange: (next: string[]) => void; max?: number; disabled?: boolean }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const [uploading, setUploading] = useState(false);
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= images.length) return;
    const next = [...images];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(null);
    setUploading(true);
    const added: string[] = [];
    try {
      for (const file of Array.from(files).slice(0, max - images.length)) {
        if (file.size > 5 * 1024 * 1024) throw new Error(`${file.name}: tamanho máximo de 5 MB.`);
        const form = new FormData();
        form.append('file', file);
        const res = await api<{ url: string }>('/admin/uploads', { form });
        added.push(res.url);
      }
    } catch (e) {
      setError(errMsg(e));
    } finally {
      if (added.length) onChange([...images, ...added]);
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const addUrl = () => {
    const u = url.trim();
    if (!/^https:\/\//i.test(u)) return setError('Informe uma URL que comece com https://');
    if (images.includes(u)) return setError('Essa imagem já foi adicionada.');
    setError(null);
    onChange([...images, u]);
    setUrl('');
  };

  const full = images.length >= max;

  return (
    <div>
      {images.length > 0 && (
        <ul className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {images.map((src, i) => (
            <li key={src} className="overflow-hidden rounded-xl bg-bg/60 ring-1 ring-white/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Imagem ${i + 1}`} className="aspect-square w-full object-cover" />
              <div className="flex items-center justify-between gap-1 p-1.5">
                <span className="px-1 text-xs text-ink/60">{i === 0 ? 'Capa' : i + 1}</span>
                <div className="flex">
                  <button type="button" className="rounded p-1.5 text-ink/70 hover:bg-white/10 disabled:opacity-30" onClick={() => move(i, -1)} disabled={disabled || i === 0} aria-label={`Mover imagem ${i + 1} para cima`}>
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" className="rounded p-1.5 text-ink/70 hover:bg-white/10 disabled:opacity-30" onClick={() => move(i, 1)} disabled={disabled || i === images.length - 1} aria-label={`Mover imagem ${i + 1} para baixo`}>
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button type="button" className="rounded p-1.5 text-rose-300 hover:bg-rose-500/20 disabled:opacity-30" onClick={() => onChange(images.filter((_, k) => k !== i))} disabled={disabled} aria-label={`Remover imagem ${i + 1}`}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple className="sr-only" id={inputId} onChange={(e) => void upload(e.target.files)} disabled={disabled || uploading || full} />
        <label htmlFor={inputId} className={`btn-ghost cursor-pointer ${disabled || uploading || full ? 'pointer-events-none opacity-50' : ''}`}>
          {uploading ? <Spinner /> : <ImagePlus className="h-4 w-4" aria-hidden />} Enviar imagens
        </label>
        <span className="text-xs text-ink/50">
          {images.length}/{max} · PNG, JPG, WEBP ou GIF até 5 MB
        </span>
      </div>

      <div className="mt-3 flex gap-2">
        <input
          className="input"
          type="url"
          inputMode="url"
          placeholder="Ou cole uma URL https://..."
          aria-label="URL da imagem"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addUrl();
            }
          }}
          disabled={disabled || full}
        />
        <button type="button" className="btn-ghost shrink-0" onClick={addUrl} disabled={disabled || full || !url.trim()}>
          Adicionar
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}
