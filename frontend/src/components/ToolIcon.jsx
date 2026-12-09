import React from 'react';
import {
  Files,
  Scissors,
  Minimize2,
  ImagePlus,
  FileImage,
  RotateCw,
  FileMinus2,
  Stamp,
  FileText,
  FileType2,
  Lock,
  Unlock,
  LayoutGrid,
  Hash,
  AlignLeft,
} from 'lucide-react';

const ICON_MAP = {
  Files,
  Scissors,
  Minimize2,
  ImagePlus,
  FileImage,
  RotateCw,
  FileMinus2,
  Stamp,
  FileText,
  FileType2,
  Lock,
  Unlock,
  LayoutGrid,
  Hash,
  AlignLeft,
};

export default function ToolIcon({ name, className = 'h-6 w-6' }) {
  const IconComponent = ICON_MAP[name] || FileText;
  return <IconComponent className={className} aria-hidden="true" />;
}
