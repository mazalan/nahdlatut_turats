'use client';

import { Puck, type Data } from '@puckeditor/core';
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
    <div className="h-full w-full">
      <Puck
        config={turatsPuckConfig}
        data={safeInitial}
        onChange={onChange}
        onPublish={onPublish}
      />
    </div>
  );
}
