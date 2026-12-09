import React, { useEffect, useRef, useState } from 'react';
import { Upload, Trash2, Link as LinkIcon, AlertCircle } from 'lucide-react';
import { StartupAvatar } from '../ui/StartupAvatar';
import { normalizeWebUrl } from '../../api/profile';

export const MAX_LOGO_SIZE_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_EXTENSIONS = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif', 'image/svg+xml'];

export interface StartupLogoFieldProps {
  startupName: string;
  category?: string | null;
  logoUrl: string;
  selectedFile: File | null;
  onLogoUrlChange: (nextUrl: string) => void;
  onFileSelect: (file: File | null) => void;
  onClearLogo?: () => void;
  isUploading?: boolean;
  helperText?: string;
}

export const StartupLogoField: React.FC<StartupLogoFieldProps> = ({
  startupName,
  category,
  logoUrl,
  selectedFile,
  onLogoUrlChange,
  onFileSelect,
  onClearLogo,
  isUploading = false,
  helperText = 'PNG, JPG, WebP, or SVG up to 2 MB. Stored permanently in the TryLo database and shown across the India map.',
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [showUrlInput, setShowUrlInput] = useState<boolean>(
    Boolean(logoUrl && !logoUrl.startsWith('/api/startups/'))
  );
  const [objectPreviewUrl, setObjectPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedFile) {
      return;
    }
    const nextPreview = URL.createObjectURL(selectedFile);
    setObjectPreviewUrl(nextPreview);
    return () => {
      URL.revokeObjectURL(nextPreview);
    };
  }, [selectedFile]);

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const mime = file.type.toLowerCase();
    const hasImageExt = /\.(png|jpe?g|webp|gif|svg)$/i.test(file.name);
    if (!ALLOWED_IMAGE_EXTENSIONS.includes(mime) && !hasImageExt) {
      setLocalError('Please choose a valid PNG, JPG, WebP, GIF, or SVG image file.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_LOGO_SIZE_BYTES) {
      setLocalError('Logo image must be 2 MB or smaller.');
      e.target.value = '';
      return;
    }

    onFileSelect(file);
    e.target.value = '';
  };

  const handleClear = () => {
    setLocalError(null);
    onFileSelect(null);
    onLogoUrlChange('');
    onClearLogo?.();
  };

  const previewLogoUrl = (selectedFile ? objectPreviewUrl : logoUrl) || null;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-[#102A35]">
          Startup Logo <span className="text-[#52656B] font-normal">(Optional)</span>
        </label>
        <button
          type="button"
          onClick={() => setShowUrlInput((prev) => !prev)}
          className="inline-flex items-center space-x-1 text-[11px] font-semibold text-[#087C80] hover:text-[#07545A] transition-colors cursor-pointer"
        >
          <LinkIcon className="h-3 w-3" />
          <span>{showUrlInput ? 'Hide URL input' : 'Or paste image URL'}</span>
        </button>
      </div>

      <div className="p-3.5 rounded-2xl bg-[#F6F5ED]/70 border border-[#DCE7E3] flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <StartupAvatar
            name={startupName || 'Startup'}
            category={category}
            logoUrl={previewLogoUrl}
            size="lg"
            shape="rounded"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-semibold text-[#102A35] truncate">
              {selectedFile
                ? selectedFile.name
                : logoUrl
                ? 'Logo configured'
                : 'No custom logo uploaded yet'}
            </p>
            <p className="text-[11px] text-[#52656B] leading-snug">
              {helperText}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
            onChange={handleFilePicked}
            className="hidden"
          />
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#07545A] hover:bg-[#087C80] disabled:opacity-50 text-white shadow-xs transition-colors cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{isUploading ? 'Uploading...' : previewLogoUrl ? 'Change Logo' : 'Upload Logo'}</span>
          </button>

          {previewLogoUrl && (
            <button
              type="button"
              disabled={isUploading}
              onClick={handleClear}
              className="inline-flex items-center space-x-1 px-3 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-[#FEE2E2]/50 text-[#52656B] hover:text-[#B91C1C] border border-[#DCE7E3] transition-colors cursor-pointer"
              title="Remove logo"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Remove</span>
            </button>
          )}
        </div>
      </div>

      {showUrlInput && (
        <div className="space-y-1">
          <input
            type="url"
            name="logo_url"
            placeholder="https://example.com/logo.png"
            value={logoUrl}
            onChange={(e) => {
              if (selectedFile) onFileSelect(null);
              onLogoUrlChange(e.target.value);
            }}
            onBlur={() => {
              if (logoUrl.trim() && !logoUrl.startsWith('/')) {
                onLogoUrlChange(normalizeWebUrl(logoUrl));
              }
            }}
            className="w-full px-3.5 py-2.5 bg-white border border-[#DCE7E3] rounded-xl text-sm text-[#102A35] placeholder-[#52656B]/60 focus:outline-none focus:border-[#087C80] focus:ring-2 focus:ring-[#087C80]/15 transition-all"
          />
        </div>
      )}

      {localError && (
        <p className="text-xs text-[#B91C1C] flex items-center space-x-1">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{localError}</span>
        </p>
      )}
    </div>
  );
};
