'use client';

import { Puck, type Data } from '@puckeditor/core';
import '@puckeditor/core/puck.css';
import { INITIAL_PUCK_DATA, isValidPuckData, turatsPuckConfig } from '@/lib/puck/config';

interface PuckPageEditorClientProps {
  initialData: Record<string, unknown> | null;
  onChange: (data: Data) => void;
  onPublish: (data: Data) => void;
}

export default function PuckPageEditorClient({
  initialData,
  onChange,
  onPublish,
}: PuckPageEditorClientProps) {
  const safeInitial: Data = isValidPuckData(initialData) ? initialData : INITIAL_PUCK_DATA;

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
      <Puck
        config={turatsPuckConfig}
        data={safeInitial}
        onChange={onChange}
        onPublish={onPublish}
      />
    </div>
  );
}
