'use client'

import React from 'react'
import { CKEditor } from '@ckeditor/ckeditor5-react'
import ClassicEditor from '@ckeditor/ckeditor5-build-classic'

interface RichTextEditorProps {
  value: string
  onChange: (data: string) => void
  placeholder?: string
}

export default function RichTextEditor({ value, onChange, placeholder }: RichTextEditorProps) {
  return (
    <div className="prose prose-sm max-w-none ck-editor-container [&_a]:text-blue-600 [&_a]:underline">
      <CKEditor
        editor={ClassicEditor as any}
        data={value}
        config={{
          placeholder: placeholder || '',
          toolbar: [
            'heading',
            '|',
            'bold',
            'italic',
            'link',
            'bulletedList',
            'numberedList',
            'blockQuote',
            'insertTable',
            'uploadImage',
            'undo',
            'redo',
          ],
        }}
        onReady={(editor) => {
          // @ts-ignore
          editor.plugins.get('FileRepository').createUploadAdapter = (loader) => {
            return {
              upload() {
                return loader.file.then((file: File | null) => new Promise((resolve, reject) => {
                  if (!file) {
                    reject('No file provided');
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () => resolve({ default: reader.result });
                  reader.onerror = error => reject(error);
                  reader.readAsDataURL(file);
                }));
              },
              abort() { }
            };
          };
        }}
        onChange={(event, editor) => {
          const data = editor.getData()
          onChange(data)
        }}
      />
      <style jsx global>{`
        .ck-editor__editable_inline {
          min-height: 150px;
          border-bottom-left-radius: 0.5rem !important;
          border-bottom-right-radius: 0.5rem !important;
        }
        .ck-toolbar {
          border-top-left-radius: 0.5rem !important;
          border-top-right-radius: 0.5rem !important;
          background-color: #f9fafb !important;
        }
        .ck.ck-editor__main > .ck-editor__editable {
          background: white;
        }
      `}</style>
    </div>
  )
}
