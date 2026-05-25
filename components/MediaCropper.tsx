'use client';

import { useEffect, useState } from 'react';
import Cropper, { Area } from 'react-easy-crop';

type CropValue = {
  focal_x: number;
  focal_y: number;
  zoom_level: number;
};

type MediaCropperProps = {
  imageUrl: string;
  value?: CropValue;
  onChange: (value: CropValue) => void;
};

export default function MediaCropper({ imageUrl, value, onChange }: MediaCropperProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(value?.zoom_level ?? 1);

  useEffect(() => {
    setZoom(value?.zoom_level ?? 1);
    setCrop({ x: 0, y: 0 });
  }, [imageUrl, value?.zoom_level]);

  const handleCropComplete = (_area: Area, croppedAreaPixels: Area) => {
    const centerX = croppedAreaPixels.x + croppedAreaPixels.width / 2;
    const centerY = croppedAreaPixels.y + croppedAreaPixels.height / 2;
    onChange({
      focal_x: Math.max(0, Math.min(100, centerX)),
      focal_y: Math.max(0, Math.min(100, centerY)),
      zoom_level: zoom,
    });
  };

  return (
    <div className="space-y-3">
      <div className="relative h-72 w-full overflow-hidden rounded-xl border border-gray-200 bg-black">
        <Cropper
          image={imageUrl}
          crop={crop}
          zoom={zoom}
          aspect={4 / 5}
          cropShape="rect"
          showGrid
          onCropChange={setCrop}
          onZoomChange={(nextZoom) => {
            setZoom(nextZoom);
            onChange({
              focal_x: value?.focal_x ?? 50,
              focal_y: value?.focal_y ?? 50,
              zoom_level: nextZoom,
            });
          }}
          onCropComplete={handleCropComplete}
        />
      </div>

      <label className="block text-sm font-medium text-gray-700">
        Zoom
        <input
          type="range"
          min="1"
          max="3"
          step="0.05"
          value={zoom}
          onChange={(event) => {
            const nextZoom = Number(event.target.value);
            setZoom(nextZoom);
            onChange({
              focal_x: value?.focal_x ?? 50,
              focal_y: value?.focal_y ?? 50,
              zoom_level: nextZoom,
            });
          }}
          className="mt-2 w-full"
        />
      </label>
    </div>
  );
}