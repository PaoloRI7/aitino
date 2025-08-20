
import React, { useCallback, useState } from 'react';
import { UploadCloudIcon } from './IconComponents';

interface ImageUploaderProps {
  onImageUpload: (file: File) => void;
  disabled: boolean;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({ onImageUpload, disabled }) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onImageUpload(e.target.files[0]);
    }
  };

  const handleDrop = useCallback((e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      onImageUpload(e.dataTransfer.files[0]);
    }
  }, [onImageUpload]);

  const handleDragOver = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragEnter = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };
  
  const handleDragLeave = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  return (
    <div className="max-w-xl mx-auto">
      <label
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        className={`flex justify-center w-full h-64 px-4 transition bg-white border-2 border-slate-300 border-dashed rounded-xl appearance-none cursor-pointer hover:border-indigo-500 focus:outline-none ${isDragging ? 'border-indigo-600 bg-indigo-50' : ''} ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
      >
        <span className="flex flex-col items-center justify-center space-x-2 text-center">
          <UploadCloudIcon className={`w-16 h-16 ${isDragging ? 'text-indigo-600' : 'text-slate-500'}`} />
          <span className="font-medium text-slate-600">
            <span className="text-indigo-600">Clicca per caricare</span> o trascina e rilascia
          </span>
          <span className="text-sm text-slate-500">
            PNG, JPG o JPEG
          </span>
        </span>
        <input
          type="file"
          name="file_upload"
          className="hidden"
          accept="image/png, image/jpeg"
          onChange={handleFileChange}
          disabled={disabled}
        />
      </label>
    </div>
  );
};