'use client';

import Image from 'next/image';

type MediaThumbnailProps = {
  src?: string | null;
  alt: string;
  type?: string | null;
  width?: number;
  height?: number;
  className?: string;
};

export default function MediaThumbnail({
  src,
  alt,
  type,
  width = 56,
  height = 56,
  className = '',
}: MediaThumbnailProps) {
  if (!src) {
    return (
      <div
        className={`flex items-center justify-center rounded-lg bg-gray-100 text-gray-400 ${className}`}
        style={{ width, height }}
      >
        <span className="text-[10px] font-medium uppercase tracking-wide">No media</span>
      </div>
    );
  }

  const isVideo = type === 'video' || /\.(mp4|webm|ogg)$/i.test(src);
  const isSupabaseMedia = src.includes('mlszrccnrqunowjihfjg.supabase.co');
  const isAmazonMedia = src.includes('m.media-amazon.com') || src.includes('images-na.ssl-images-amazon.com');
  const isLocalImagePath = src.startsWith('/') || src.startsWith('data:') || src.startsWith('blob:');
  const isDirectImageFile = /\.(png|jpe?g|gif|webp|avif|bmp|svg)$/i.test(src);
  const useNextImage = !isVideo && isDirectImageFile && (isSupabaseMedia || isAmazonMedia || isLocalImagePath);

  return (
    <div className={`overflow-hidden rounded-lg bg-gray-100 ${className}`} style={{ width, height }}>
      {isVideo ? (
        <video src={src} muted playsInline preload="metadata" className="h-full w-full object-cover" />
      ) : useNextImage ? (
        <Image src={src} alt={alt} width={width} height={height} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gray-100 text-center text-[10px] font-medium uppercase tracking-wide text-gray-500">
          <span className="max-w-full truncate px-2">Media link</span>
        </div>
      )}
    </div>
  );
}